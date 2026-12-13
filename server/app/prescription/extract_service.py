"""Shared prescription OCR + persistence (same logic as POST /api/prescriptions/extract)."""
from __future__ import annotations

import json
import uuid
from concurrent.futures import ThreadPoolExecutor
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import Settings
from app.consensus.engine import build_consensus
from app.db.models import ConsentRecord, Medicine, Prescription, PrescriptionPage, ReaderMetric
from app.parser.rules import MedicineCatalog
from app.readers.registry import build_readers, run_with_fallback
from app.readers.schema import ExtractionResult, PageQuality, ReadersUsed
from app.security.crypto import EncryptedImageStore
from app.vision.preprocessor import ProcessedPage


class AllReadersUnavailableError(Exception):
    pass


def run_prescription_extraction(
    *,
    cfg: Settings,
    db: Session,
    image_store: EncryptedImageStore,
    catalog: MedicineCatalog,
    reader_overrides: dict[str, Any] | None,
    pages: list[ProcessedPage],
    consent_store: bool,
    consent_cloud: bool,
    reader_mode: str = "auto",
) -> ExtractionResult:
    if not consent_store:
        raise ValueError("consent_store_required")

    processed_imgs = [p.processed_png for p in pages]
    raw_imgs = [p.raw_bytes for p in pages]

    effective_local_only = cfg.local_only or (not consent_cloud) or (reader_mode == "local_only")
    readers = reader_overrides or build_readers(
        cfg, override_mode="local_only" if effective_local_only else reader_mode
    )

    preferred_primary = cfg.primary_reader if reader_mode in ("auto", "local_only") else reader_mode
    preferred_secondary = cfg.secondary_reader
    gemini = readers.get("gemini")
    if not effective_local_only and reader_mode == "auto" and gemini is not None and gemini.is_available():
        if preferred_primary != "gemini":
            preferred_secondary = preferred_primary
        preferred_primary = "gemini"
    if not effective_local_only and preferred_secondary != preferred_primary:
        with ThreadPoolExecutor(max_workers=2) as pool:
            fut_p = pool.submit(
                run_with_fallback, readers, preferred_primary, processed_imgs, effective_local_only,
                raw_pages_png=raw_imgs,
            )
            fut_s = pool.submit(
                run_with_fallback,
                readers,
                preferred_secondary,
                processed_imgs,
                effective_local_only,
                {preferred_primary},
                raw_pages_png=raw_imgs,
            )
            primary_res, prim_metrics, fb1 = fut_p.result()
            secondary_res, sec_metrics, fb2 = fut_s.result()
            if (
                primary_res is not None
                and secondary_res is not None
                and secondary_res.reader_id == primary_res.reader_id
            ):
                secondary_res, more_metrics, _ = run_with_fallback(
                    readers,
                    cfg.secondary_reader,
                    processed_imgs,
                    effective_local_only,
                    {preferred_primary, primary_res.reader_id},
                    raw_pages_png=raw_imgs,
                )
                sec_metrics = sec_metrics + more_metrics
    else:
        primary_res, prim_metrics, fb1 = run_with_fallback(
            readers, preferred_primary, processed_imgs, local_only=effective_local_only,
            raw_pages_png=raw_imgs,
        )
        sec_metrics = []
        fb2 = False
        secondary_res = None
        if primary_res is not None:
            secondary_res, sec_metrics, fb2 = run_with_fallback(
                readers,
                cfg.secondary_reader,
                processed_imgs,
                local_only=effective_local_only,
                exclude={primary_res.reader_id},
                raw_pages_png=raw_imgs,
            )

    for m in prim_metrics + sec_metrics:
        db.add(
            ReaderMetric(
                id=f"met_{uuid.uuid4().hex[:12]}",
                reader_id=str(m["reader_id"]),
                success=bool(m["success"]),
                latency_ms=int(m["latency_ms"]),  # type: ignore[arg-type]
                error_code=str(m["error_code"]) if m["error_code"] else None,
            )
        )
    db.commit()

    if primary_res is None:
        raise AllReadersUnavailableError()

    active_rows = db.execute(
        select(Medicine.prescription_id, Medicine.name)
        .join(Prescription, Prescription.id == Medicine.prescription_id)
        .where(Prescription.status == "active", Medicine.confirmed.is_(True))
    ).all()
    active_meds = [(str(r[0]), str(r[1])) for r in active_rows]

    header, medicines = build_consensus(
        primary_res.output,
        secondary_res.output if secondary_res else None,
        catalog,
        active_meds,
    )

    rx_id = f"rx_{uuid.uuid4().hex[:12]}"
    db.add(
        Prescription(
            id=rx_id,
            title=str(header.doctor.value or "Prescription"),
            doctor=str(header.doctor.value or "UNREADABLE"),
            clinic=str(header.clinic.value or ""),
            prescribed_date=str(header.date.value or ""),
            patient_name=str(header.patient_name.value) if header.patient_name.value else None,
            patient_age=str(header.patient_age.value) if header.patient_age.value else None,
            diagnosis=str(header.diagnosis.value) if header.diagnosis.value else None,
            status="draft_unconfirmed",
            reader_primary=primary_res.reader_id,
            reader_secondary=secondary_res.reader_id if secondary_res else None,
            consent_cloud=not effective_local_only,
        )
    )
    db.add(
        ConsentRecord(
            id=f"cns_{uuid.uuid4().hex[:12]}",
            prescription_id=rx_id,
            store=True,
            cloud=not effective_local_only,
        )
    )
    for p in pages:
        enc_img = image_store.encrypt_and_save(f"{rx_id}_p{p.page_index}", p.processed_png)
        enc_thumb = image_store.encrypt_and_save(f"{rx_id}_p{p.page_index}_thumb", p.thumb_png)
        db.add(
            PrescriptionPage(
                id=f"pg_{uuid.uuid4().hex[:12]}",
                prescription_id=rx_id,
                page_index=p.page_index,
                encrypted_image_path=str(enc_img),
                encrypted_thumb_path=str(enc_thumb),
                quality_score=p.quality_score,
                retake_reasons_json=json.dumps(p.retake_reasons),
                width=p.width,
                height=p.height,
            )
        )
    for med in medicines:
        db.add(
            Medicine(
                id=med.id,
                prescription_id=rx_id,
                name=str(med.name.value),
                strength=str(med.strength.value),
                form=str(med.form.value),
                dose=str(med.dose.value),
                frequency_raw=str(med.frequency.value),
                parsed_schedule_json=json.dumps(med.parsed_schedule),
                food_timing=str(med.food_timing.value),
                duration_days=str(med.duration_days.value),
                instructions=str(med.instructions.value),
                page_index=med.page_index,
                source_line_index=med.source_line_index,
                bbox_json=json.dumps(med.bbox) if med.bbox else None,
                confirmed=False,
            )
        )
    db.commit()

    return ExtractionResult(
        prescription_id=rx_id,
        readers_used=ReadersUsed(
            primary=primary_res.reader_id,
            secondary=secondary_res.reader_id if secondary_res else None,
            fallback_triggered=fb1 or fb2,
        ),
        pages=[
            PageQuality(
                page_index=p.page_index,
                quality_score=p.quality_score,
                retake_reasons=list(p.retake_reasons),
                width=p.width,
                height=p.height,
            )
            for p in pages
        ],
        header=header,
        medicines=medicines,
    )
