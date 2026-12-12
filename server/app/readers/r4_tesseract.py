"""R4: Last-resort local Tesseract OCR + deterministic rule-based parser."""
from __future__ import annotations

import io
import shutil
from PIL import Image
import pytesseract

from app.readers.base import PrescriptionReader, ReaderUnavailableError
from app.readers.ocr_parser import OcrLine, ocr_lines_to_prescription
from app.readers.schema import RawPrescriptionOutput


class TesseractReader(PrescriptionReader):
    reader_id = "tesseract"
    is_cloud = False

    def is_available(self) -> bool:
        return shutil.which("tesseract") is not None

    def read(self, pages_png: list[bytes]) -> RawPrescriptionOutput:
        if not self.is_available():
            raise ReaderUnavailableError("Tesseract binary is not installed on PATH.")
        lines: list[OcrLine] = []
        for page_idx, png in enumerate(pages_png):
            img = Image.open(io.BytesIO(png)).convert("RGB")
            w, h = img.size
            data = pytesseract.image_to_data(img, output_type=pytesseract.Output.DICT)
            grouped: dict[tuple[int, int, int], list[tuple[str, int, int, int, int]]] = {}
            n = len(data.get("text", []))
            for i in range(n):
                txt = str(data["text"][i]).strip()
                if not txt:
                    continue
                key = (int(data["block_num"][i]), int(data["par_num"][i]), int(data["line_num"][i]))
                grouped.setdefault(key, []).append(
                    (txt, int(data["left"][i]), int(data["top"][i]), int(data["width"][i]), int(data["height"][i]))
                )
            for line_idx, words in enumerate(grouped.values()):
                line_text = " ".join(w_[0] for w_ in words)
                x1 = min(w_[1] for w_ in words) / max(1, w)
                y1 = min(w_[2] for w_ in words) / max(1, h)
                x2 = max(w_[1] + w_[3] for w_ in words) / max(1, w)
                y2 = max(w_[2] + w_[4] for w_ in words) / max(1, h)
                lines.append(
                    OcrLine(
                        text=line_text,
                        page_index=page_idx,
                        line_index=line_idx,
                        bbox=(round(x1, 4), round(y1, 4), round(x2, 4), round(y2, 4)),
                    )
                )
        return ocr_lines_to_prescription(lines)
