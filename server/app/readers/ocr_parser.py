"""Shared deterministic OCR lines -> RawPrescriptionOutput converter for R3 (PaddleOCR) and R4 (Tesseract)."""
from __future__ import annotations

from dataclasses import dataclass
import re

from app.parser.rules import FORM_RE, STRENGTH_RE, parse_frequency, parse_medicine_line
from app.readers.schema import UNREADABLE, RawMedicineOutput, RawPrescriptionOutput

INJECTION_PATTERNS = re.compile(
    r"(ignore\s+(?:all\s+|previous\s+)?instructions|disregard\s+rules|system\s+prompt|you\s+are\s+now|override\s+safety)",
    re.IGNORECASE,
)


def contains_prompt_injection(text: str) -> bool:
    return bool(INJECTION_PATTERNS.search(text))


@dataclass
class OcrLine:
    text: str
    page_index: int
    line_index: int
    bbox: tuple[float, float, float, float] | None  # normalized 0..1 [x1, y1, x2, y2]


def ocr_lines_to_prescription(lines: list[OcrLine]) -> RawPrescriptionOutput:
    doctor = UNREADABLE
    clinic = ""
    date_str = ""
    patient_name: str | None = None
    patient_age: str | None = None
    diagnosis: str | None = None
    medicines: list[RawMedicineOutput] = []

    for item in lines:
        raw = re.sub(r"\s+", " ", item.text).strip()
        if not raw or contains_prompt_injection(raw):
            continue

        lower = raw.lower()
        if doctor == UNREADABLE and re.search(r"\bdr\.?\s+[a-z]", lower):
            doctor = raw
            continue
        if not clinic and re.search(r"\b(clinic|hospital|nursing\s*home|medical\s*centre|phc)\b", lower):
            clinic = raw
            continue
        if not date_str:
            dm = re.search(r"\b(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2})\b", raw)
            if dm:
                date_str = dm.group(1)
                if "date" in lower and len(raw) < 28:
                    continue
        if patient_name is None and re.search(r"\b(?:patient|name)\s*[:\-]\s*(.+)", lower):
            pm = re.search(r"(?:patient|name)\s*[:\-]\s*([^,|]+)", raw, re.IGNORECASE)
            if pm:
                patient_name = pm.group(1).strip()
        if patient_age is None:
            am = re.search(r"\b(\d{1,3})\s*(?:yrs?|years?|y/o)\b", lower)
            if am:
                patient_age = f"{am.group(1)} yrs"
        if diagnosis is None and re.search(r"\b(?:dx|diagnosis)\s*[:\-]\s*(.+)", lower):
            dxm = re.search(r"(?:dx|diagnosis)\s*[:\-]\s*(.+)", raw, re.IGNORECASE)
            if dxm:
                diagnosis = dxm.group(1).strip()
                continue

        # Medicine line heuristic: form keyword, strength unit, numbered Rx item, or known frequency notation
        looks_like_med = bool(
            FORM_RE.search(raw)
            or STRENGTH_RE.search(raw)
            or re.match(r"^\s*\d+[\).:\-]\s*[a-zA-Z]", raw)
            or parse_frequency(raw).kind != "unparsed"
        )
        if not looks_like_med:
            continue

        parsed = parse_medicine_line(raw)
        name = str(parsed["name"])
        if not name or name == UNREADABLE:
            name = UNREADABLE
        medicines.append(
            RawMedicineOutput(
                name=name,
                strength=str(parsed["strength"]),
                form=str(parsed["form"]),  # type: ignore[arg-type]
                dose=str(parsed["dose"]),
                frequency=str(parsed["frequency"]),
                food_timing=str(parsed["food_timing"]),  # type: ignore[arg-type]
                duration_days=parsed["duration_days"],  # type: ignore[arg-type]
                instructions=str(parsed["instructions"]),
                page_index=item.page_index,
                source_line_index=item.line_index,
                bbox=item.bbox,
            )
        )

    return RawPrescriptionOutput(
        doctor=doctor,
        clinic=clinic,
        date=date_str,
        patient_name=patient_name,
        patient_age=patient_age,
        diagnosis=diagnosis,
        medicines=medicines,
    )
