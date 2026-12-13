"""WhatsApp prescription uploads — delegates to the same pipeline as the PWA extract API."""
from __future__ import annotations

from typing import Any

from sqlalchemy.orm import Session

from app.config import Settings
from app.parser.rules import MedicineCatalog
from app.prescription.extract_service import AllReadersUnavailableError, run_prescription_extraction
from app.security.crypto import EncryptedImageStore
from app.vision.preprocessor import UploadValidationError, preprocess_page, validate_and_rasterize


def _format_rx_reply_te(*, rx_id: str, doctor: str, clinic: str, med_lines: list[str], flagged: int) -> str:
    lines = [
        "ప్రిస్క్రిప్షన్ చదివాము (ఇంకా నిర్ధారణ కాదు — వైద్య సలహా కాదు).",
        f"ID: {rx_id}",
    ]
    if doctor and doctor != "UNREADABLE":
        lines.append(f"Doctor: {doctor}")
    if clinic:
        lines.append(f"Clinic: {clinic}")
    if med_lines:
        lines.append("\nMedicines:")
        lines.extend(med_lines[:8])
        if len(med_lines) > 8:
            lines.append(f"… +{len(med_lines) - 8} more")
    if flagged:
        lines.append(f"\n⚠️ {flagged} field(s) need review in the app.")
    lines.append("\nమీ ప్రశ్న ఇక్కడే అడగండి (మందు పేరు / డోస్). లేదా లక్షణాలు టెక్స్ట్‌లో చెప్పండి.")
    return "\n".join(lines)


def extract_prescription_from_bytes(
    cfg: Settings,
    db: Session,
    image_store: EncryptedImageStore,
    catalog: MedicineCatalog,
    reader_overrides: dict[str, Any] | None,
    data: bytes,
    *,
    filename: str,
    content_type: str | None,
    consent_cloud: bool | None = None,
) -> tuple[str, str]:
    """Returns (prescription_id, user-facing reply text)."""
    try:
        raw_pages = validate_and_rasterize(
            data,
            filename=filename,
            content_type=content_type or "application/octet-stream",
            max_mb=cfg.max_upload_mb,
            max_pages=cfg.max_pages_per_rx,
        )
    except UploadValidationError as exc:
        raise UploadValidationError(exc.code, exc.message_en, exc.message_te) from exc

    pages = [preprocess_page(p, idx) for idx, p in enumerate(raw_pages)]
    use_cloud = consent_cloud if consent_cloud is not None else (not cfg.local_only and bool(cfg.gemini_api_key))

    try:
        result = run_prescription_extraction(
            cfg=cfg,
            db=db,
            image_store=image_store,
            catalog=catalog,
            reader_overrides=reader_overrides,
            pages=pages,
            consent_store=True,
            consent_cloud=use_cloud,
            reader_mode="auto",
        )
    except AllReadersUnavailableError as exc:
        raise RuntimeError("no_reader") from exc

    med_lines: list[str] = []
    flagged = 0
    for med in result.medicines:
        name = str(med.name.value)
        dose = str(med.dose.value)
        freq = str(med.frequency.value)
        if med.name.status == "flagged" or med.dose.status == "flagged":
            flagged += 1
        line = f"• {name}"
        if dose and dose != "UNREADABLE":
            line += f" — {dose}"
        if freq and freq != "UNREADABLE":
            line += f", {freq}"
        med_lines.append(line)

    doctor = str(result.header.doctor.value or "")
    clinic = str(result.header.clinic.value or "")
    reply = _format_rx_reply_te(
        rx_id=result.prescription_id,
        doctor=doctor,
        clinic=clinic,
        med_lines=med_lines,
        flagged=flagged,
    )
    return result.prescription_id, reply