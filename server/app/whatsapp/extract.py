"""WhatsApp prescription uploads — delegates to the same pipeline as the PWA extract API."""
from __future__ import annotations

from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import Settings
from app.db.models import Medicine, Prescription
from app.parser.rules import MedicineCatalog
from app.prescription.extract_service import AllReadersUnavailableError, run_prescription_extraction
from app.security.crypto import EncryptedImageStore
from app.vision.preprocessor import UploadValidationError, preprocess_page, validate_and_rasterize
from app.whatsapp.display import format_initial_prescription_reply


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

    rx = db.get(Prescription, result.prescription_id)
    if rx is None:
        raise RuntimeError("persist_failed")
    meds = list(
        db.execute(select(Medicine).where(Medicine.prescription_id == result.prescription_id)).scalars().all()
    )
    reply = format_initial_prescription_reply(result, rx, meds, catalog)
    return result.prescription_id, reply