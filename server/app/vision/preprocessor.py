"""Upload validation, multi-page PDF rasterization, OpenCV preprocessing, and quality scoring."""
from __future__ import annotations

from dataclasses import dataclass
import io
from typing import Literal

import cv2
import numpy as np
from PIL import Image, ImageOps
import pypdfium2 as pdfium

RetakeReason = Literal["too_dark", "blurry", "glare", "cropped"]

ALLOWED_IMAGE_MIMES = {"image/jpeg", "image/jpg", "image/png", "image/webp"}
ALLOWED_PDF_MIMES = {"application/pdf"}
MAX_WORK_DIM = 1600


class UploadValidationError(ValueError):
    def __init__(self, code: str, message_en: str, message_te: str) -> None:
        super().__init__(message_en)
        self.code = code
        self.message_en = message_en
        self.message_te = message_te


@dataclass
class ProcessedPage:
    page_index: int
    raw_bytes: bytes
    processed_png: bytes
    thumb_png: bytes
    quality_score: float
    retake_reasons: list[RetakeReason]
    width: int
    height: int
    deskew_angle: float


def _detect_magic_kind(data: bytes) -> str | None:
    if data.startswith(b"\xff\xd8\xff"):
        return "jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if data.startswith(b"RIFF") and data[8:12] == b"WEBP":
        return "webp"
    if data.startswith(b"%PDF-"):
        return "pdf"
    return None


def validate_and_rasterize(
    data: bytes,
    filename: str,
    content_type: str | None,
    max_mb: int = 15,
    max_pages: int = 6,
) -> list[bytes]:
    """Validates file magic bytes, size, and page count; returns list of RGB PNG bytes per page."""
    if not data:
        raise UploadValidationError(
            "empty_file",
            "The uploaded file is empty.",
            "అప్‌లోడ్ చేసిన ఫైల్ ఖాళీగా ఉంది.",
        )
    if len(data) > max_mb * 1024 * 1024:
        raise UploadValidationError(
            "file_too_large",
            f"File exceeds the {max_mb} MB limit.",
            f"ఫైల్ పరిమాణం {max_mb} MB కంటే ఎక్కువగా ఉంది.",
        )

    kind = _detect_magic_kind(data)
    if kind is None:
        raise UploadValidationError(
            "unsupported_type",
            f"Unsupported or unreadable file ({filename}). Please upload JPG, PNG, WebP, or PDF.",
            "ఈ ఫైల్ చదవలేకపోయాము. దయచేసి JPG, PNG, WebP లేదా PDF అప్‌లోడ్ చేయండి.",
        )

    if kind == "pdf":
        try:
            doc = pdfium.PdfDocument(io.BytesIO(data))
        except Exception as exc:
            raise UploadValidationError(
                "corrupt_pdf",
                "Could not read this PDF file.",
                "ఈ PDF ఫైల్‌ను తెరవలేకపోయాము.",
            ) from exc
        n_pages = len(doc)
        if n_pages == 0:
            raise UploadValidationError("empty_pdf", "PDF has no pages.", "PDFలో పేజీలు లేవు.")
        if n_pages > max_pages:
            raise UploadValidationError(
                "too_many_pages",
                f"PDF has {n_pages} pages; maximum allowed is {max_pages}.",
                f"PDFలో {n_pages} పేజీలు ఉన్నాయి; గరిష్టంగా {max_pages} పేజీలు మాత్రమే అనుమతి.",
            )
        pages_png: list[bytes] = []
        for idx in range(n_pages):
            page = doc[idx]
            bitmap = page.render(scale=2.0)
            pil_img = bitmap.to_pil().convert("RGB")
            if max(pil_img.size) > MAX_WORK_DIM:
                pil_img.thumbnail((MAX_WORK_DIM, MAX_WORK_DIM), Image.Resampling.BILINEAR)
            buf = io.BytesIO()
            pil_img.save(buf, format="PNG", compress_level=1)
            pages_png.append(buf.getvalue())
        return pages_png

    try:
        pil_img = Image.open(io.BytesIO(data))
        pil_img = ImageOps.exif_transpose(pil_img).convert("RGB")
        if max(pil_img.size) > MAX_WORK_DIM:
            pil_img.thumbnail((MAX_WORK_DIM, MAX_WORK_DIM), Image.Resampling.BILINEAR)
    except Exception as exc:
        raise UploadValidationError(
            "corrupt_image",
            "Could not decode this image file.",
            "ఈ ఫోటోను చదవలేకపోయాము. దయచేసి మళ్లీ తీయండి.",
        ) from exc

    buf = io.BytesIO()
    pil_img.save(buf, format="PNG", compress_level=1)
    return [buf.getvalue()]


def _deskew_image(bgr: np.ndarray) -> tuple[np.ndarray, float]:
    h, w = bgr.shape[:2]
    scale = min(1.0, 600.0 / max(1, max(h, w)))
    small = cv2.resize(bgr, (max(1, int(w * scale)), max(1, int(h * scale))), interpolation=cv2.INTER_AREA) if scale < 1.0 else bgr
    gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
    inv = cv2.bitwise_not(gray)
    thresh = cv2.threshold(inv, 0, 255, cv2.THRESH_BINARY | cv2.THRESH_OTSU)[1]
    coords = np.column_stack(np.where(thresh > 0))
    if len(coords) < 50:
        return bgr, 0.0
    rect = cv2.minAreaRect(coords)
    angle = float(rect[-1])
    if angle < -45:
        angle = -(90 + angle)
    elif angle > 45:
        angle = 90 - angle
    else:
        angle = -angle
    # Ignore negligible tilt (< 1 deg) or wild noise (> 20 deg)
    if abs(angle) < 1.0 or abs(angle) > 20.0:
        return bgr, 0.0
    center = (w // 2, h // 2)
    mat = cv2.getRotationMatrix2D(center, angle, 1.0)
    rotated = cv2.warpAffine(bgr, mat, (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    return rotated, round(angle, 2)


def _perspective_document_rect(bgr: np.ndarray) -> np.ndarray:
    """Attempts mild 4-point perspective correction if a clear bright page quad fills >40% of frame."""
    h, w = bgr.shape[:2]
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    blurred = cv2.GaussianBlur(gray, (5, 5), 0)
    edges = cv2.Canny(blurred, 50, 150)
    contours, _ = cv2.findContours(edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        return bgr
    contours = sorted(contours, key=cv2.contourArea, reverse=True)[:5]
    img_area = float(h * w)
    for c in contours:
        area = cv2.contourArea(c)
        if area < 0.4 * img_area:
            continue
        peri = cv2.arcLength(c, True)
        approx = cv2.approxPolyDP(c, 0.02 * peri, True)
        if len(approx) == 4:
            pts = approx.reshape(4, 2).astype("float32")
            s = pts.sum(axis=1)
            diff = np.diff(pts, axis=1)
            ordered = np.array(
                [
                    pts[np.argmin(s)],
                    pts[np.argmin(diff)],
                    pts[np.argmax(s)],
                    pts[np.argmax(diff)],
                ],
                dtype="float32",
            )
            dst = np.array([[0, 0], [w - 1, 0], [w - 1, h - 1], [0, h - 1]], dtype="float32")
            m = cv2.getPerspectiveTransform(ordered, dst)
            return cv2.warpPerspective(bgr, m, (w, h))
    return bgr


def preprocess_page(png_bytes: bytes, page_index: int = 0) -> ProcessedPage:
    """Runs OpenCV enhancement (perspective, deskew, shadow/glare suppression, CLAHE, denoise) and quality check."""
    arr = np.frombuffer(png_bytes, dtype=np.uint8)
    bgr = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if bgr is None:
        raise UploadValidationError("corrupt_image", "Image decode failed.", "ఫోటో చదవలేకపోయాము.")

    h, w = bgr.shape[:2]
    if max(h, w) > MAX_WORK_DIM:
        scale_up = MAX_WORK_DIM / float(max(h, w))
        bgr = cv2.resize(bgr, (max(1, int(w * scale_up)), max(1, int(h * scale_up))), interpolation=cv2.INTER_AREA)
        h, w = bgr.shape[:2]
    gray_raw = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)

    # Quality metrics on original normalized image
    mean_brightness = float(np.mean(gray_raw))
    blur_var = float(cv2.Laplacian(gray_raw, cv2.CV_64F).var())
    glare_ratio = float(np.mean(gray_raw >= 252))

    # Border-touch heuristic for cropped text: dark ink pixels hugging extreme left/right/top/bottom edges
    edges = cv2.Canny(gray_raw, 60, 160)
    border_band = max(2, min(h, w) // 100)
    border_density = float(
        np.mean(
            np.concatenate(
                [
                    edges[:border_band, :].ravel(),
                    edges[-border_band:, :].ravel(),
                    edges[:, :border_band].ravel(),
                    edges[:, -border_band:].ravel(),
                ]
            )
            > 0
        )
    )

    retake_reasons: list[RetakeReason] = []
    if mean_brightness < 65.0:
        retake_reasons.append("too_dark")
    if blur_var < 35.0:
        retake_reasons.append("blurry")
    if glare_ratio > 0.35 and mean_brightness > 215.0:
        # Only flag glare when bright hotspots wash out large regions (clean white paper has uniform high brightness without specular blowout)
        std_val = float(np.std(gray_raw))
        if std_val < 20.0:
            retake_reasons.append("glare")
    if border_density > 0.14:
        retake_reasons.append("cropped")

    # Compute overall 0..1 quality score
    brightness_score = max(0.0, min(1.0, (mean_brightness - 35.0) / 100.0))
    sharpness_score = max(0.0, min(1.0, blur_var / 140.0))
    score = round(0.45 * sharpness_score + 0.35 * brightness_score + 0.20 * (1.0 - min(1.0, border_density * 3)), 3)
    if retake_reasons:
        score = min(score, 0.55)

    # Enhancement pipeline
    warped = _perspective_document_rect(bgr)
    deskewed, angle = _deskew_image(warped)

    # Shadow & illumination normalization via morphological background division on L-channel
    lab = cv2.cvtColor(deskewed, cv2.COLOR_BGR2LAB)
    l_chan, a_chan, b_chan = cv2.split(lab)
    bg_kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31))
    background = cv2.morphologyEx(l_chan, cv2.MORPH_DILATE, bg_kernel)
    norm_l = cv2.divide(l_chan, np.maximum(background, 1), scale=255)
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    enhanced_l = clahe.apply(norm_l)
    merged_lab = cv2.merge((enhanced_l, a_chan, b_chan))
    enhanced_bgr = cv2.cvtColor(merged_lab, cv2.COLOR_LAB2BGR)
    # Fast edge-preserving smoothing (orders of magnitude faster than fastNlMeansDenoisingColored)
    denoised = cv2.bilateralFilter(enhanced_bgr, 5, 25, 25)

    ok, enc = cv2.imencode(".png", denoised, [cv2.IMWRITE_PNG_COMPRESSION, 1])
    if not ok:
        raise UploadValidationError("encode_failed", "Failed to encode processed image.", "ఫోటో ప్రాసెస్ కాలేదు.")

    # Thumbnail (max width 480)
    scale = min(1.0, 480.0 / max(1, w))
    thumb = cv2.resize(denoised, (max(1, int(w * scale)), max(1, int(h * scale))), interpolation=cv2.INTER_AREA)
    ok_t, enc_t = cv2.imencode(".png", thumb, [cv2.IMWRITE_PNG_COMPRESSION, 1])
    if not ok_t:
        enc_t = enc

    return ProcessedPage(
        page_index=page_index,
        raw_bytes=png_bytes,
        processed_png=enc.tobytes(),
        thumb_png=enc_t.tobytes(),
        quality_score=score,
        retake_reasons=retake_reasons,
        width=w,
        height=h,
        deskew_angle=angle,
    )
