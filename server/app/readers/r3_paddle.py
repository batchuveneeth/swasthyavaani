"""R3: Local PaddleOCR / RapidOCR (PP-OCR ONNX) + deterministic rule-based parser."""
from __future__ import annotations

import io
import threading
import numpy as np
from PIL import Image

from app.readers.base import PrescriptionReader, ReaderUnavailableError
from app.readers.ocr_parser import OcrLine, ocr_lines_to_prescription
from app.readers.schema import RawPrescriptionOutput

_ENGINE_LOCK = threading.Lock()
_CACHED_BACKEND: tuple[str, object] | None = None


def _get_local_ocr_engine() -> tuple[str, object]:
    global _CACHED_BACKEND
    with _ENGINE_LOCK:
        if _CACHED_BACKEND is not None:
            return _CACHED_BACKEND
        try:
            from paddleocr import PaddleOCR  # type: ignore[import-not-found]

            engine = PaddleOCR(use_angle_cls=True, lang="en", show_log=False)
            _CACHED_BACKEND = ("paddleocr", engine)
            return _CACHED_BACKEND
        except ImportError:
            pass
        try:
            from rapidocr import RapidOCR  # type: ignore[import-not-found]

            engine = RapidOCR()
            _CACHED_BACKEND = ("rapidocr", engine)
            return _CACHED_BACKEND
        except (ImportError, OSError) as exc:
            raise ReaderUnavailableError(
                "Local OCR engine unavailable (install onnxruntime for RapidOCR or paddleocr)."
            ) from exc


class PaddleOcrReader(PrescriptionReader):
    reader_id = "paddle"
    is_cloud = False

    def is_available(self) -> bool:
        try:
            import paddleocr  # noqa: F401
            return True
        except ImportError:
            pass
        try:
            import rapidocr  # noqa: F401
            return True
        except ImportError:
            return False

    def read(self, pages_png: list[bytes]) -> RawPrescriptionOutput:
        kind, ocr = _get_local_ocr_engine()
        lines: list[OcrLine] = []
        for page_idx, png in enumerate(pages_png):
            img = Image.open(io.BytesIO(png)).convert("RGB")
            w, h = img.size
            arr = np.array(img)
            raw_entries: list[tuple[tuple[float, float, float, float], str]] = []

            if kind == "paddleocr":
                result = ocr.ocr(arr, cls=True)  # type: ignore[attr-defined]
                entries = result[0] if result and result[0] else []
                for entry in entries:
                    box, (text, _conf) = entry
                    xs = [float(pt[0]) for pt in box]
                    ys = [float(pt[1]) for pt in box]
                    bbox = (
                        round(min(xs) / max(1, w), 4),
                        round(min(ys) / max(1, h), 4),
                        round(max(xs) / max(1, w), 4),
                        round(max(ys) / max(1, h), 4),
                    )
                    raw_entries.append((bbox, str(text)))
            else:
                # RapidOCR returns RapidOCROutput(boxes=..., txts=...)
                res = ocr(arr)  # type: ignore[operator]
                txts = getattr(res, "txts", None) or ()
                boxes = getattr(res, "boxes", None)
                if boxes is None:
                    boxes = []
                for box, text in zip(boxes, txts):
                    xs = [float(pt[0]) for pt in box]
                    ys = [float(pt[1]) for pt in box]
                    bbox = (
                        round(min(xs) / max(1, w), 4),
                        round(min(ys) / max(1, h), 4),
                        round(max(xs) / max(1, w), 4),
                        round(max(ys) / max(1, h), 4),
                    )
                    raw_entries.append((bbox, str(text)))

            # Group detections that lie on the same horizontal line (within ~2.2% page height)
            raw_entries.sort(key=lambda item: (item[0][1], item[0][0]))
            grouped_rows: list[list[tuple[tuple[float, float, float, float], str]]] = []
            for entry in raw_entries:
                bbox, _txt = entry
                cy = (bbox[1] + bbox[3]) / 2.0
                placed = False
                if grouped_rows:
                    last_row = grouped_rows[-1]
                    last_cy = sum((r[0][1] + r[0][3]) / 2.0 for r in last_row) / len(last_row)
                    if abs(cy - last_cy) <= 0.022:
                        last_row.append(entry)
                        placed = True
                if not placed:
                    grouped_rows.append([entry])

            for line_idx, row in enumerate(grouped_rows):
                row.sort(key=lambda item: item[0][0])
                merged_text = " ".join(txt.strip() for _, txt in row if txt.strip())
                if not merged_text:
                    continue
                x1 = min(b[0][0] for b in row)
                y1 = min(b[0][1] for b in row)
                x2 = max(b[0][2] for b in row)
                y2 = max(b[0][3] for b in row)
                lines.append(
                    OcrLine(
                        text=merged_text,
                        page_index=page_idx,
                        line_index=line_idx,
                        bbox=(round(x1, 4), round(y1, 4), round(x2, 4), round(y2, 4)),
                    )
                )
        return ocr_lines_to_prescription(lines)
