import base64
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager
from datetime import date, datetime, timedelta, timezone
import hashlib
import json
from pathlib import Path
import time
from typing import Any
import uuid

from fastapi import Depends, FastAPI, File, Form, HTTPException, Query, Request, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sqlalchemy import delete, func, or_, select
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.consensus.engine import build_consensus
from app.db.models import (
    Base,
    Medicine,
    Prescription,
    PrescriptionPage,
    PushSubscription,
    ReaderMetric,
    Reminder,
    UserSettings,
)
from app.db.session import create_session_factory, db_session_dep
from app.parser.rules import MedicineCatalog
from app.readers.registry import build_readers, run_with_fallback
from app.readers.schema import ExtractionResult, PageQuality, ReadersUsed
from app.scheduler.engine import build_reminders_for_prescription, evaluate_missed_and_course
from app.scheduler.push_worker import send_web_push_payload, start_scheduler
from app.security.crypto import EncryptedImageStore
from app.vision.preprocessor import ProcessedPage, UploadValidationError, preprocess_page, validate_and_rasterize


class ConfirmFieldInput(BaseModel):
    value: Any
    status: str = Field(pattern="^(agreed|confirmed|marked_unreadable)$")


class ConfirmMedicineInput(BaseModel):
    id: str
    name: ConfirmFieldInput
    strength: ConfirmFieldInput
    form: ConfirmFieldInput
    dose: ConfirmFieldInput
    frequency: ConfirmFieldInput
    food_timing: ConfirmFieldInput
    duration_days: ConfirmFieldInput
    instructions: ConfirmFieldInput


class ConfirmPrescriptionPayload(BaseModel):
    doctor: ConfirmFieldInput
    clinic: ConfirmFieldInput
    date: ConfirmFieldInput
    patient_name: ConfirmFieldInput
    patient_age: ConfirmFieldInput
    diagnosis: ConfirmFieldInput
    start_date: str | None = None
    timezone: str = "Asia/Kolkata"
    medicines: list[ConfirmMedicineInput] = Field(min_length=1)


class UpdatePrescriptionPayload(BaseModel):
    doctor: str | None = Field(default=None, max_length=200)
    clinic: str | None = Field(default=None, max_length=200)
    date: str | None = Field(default=None, max_length=64)
    status: str | None = Field(default=None, pattern="^(active|archived)$")


class ReminderRespondPayload(BaseModel):
    action: str = Field(pattern="^(taken|snooze|skip|sos_log)$")
    source: str = Field(default="tap", pattern="^(voice|text|tap|push_action)$")
    medicine_id: str | None = None
    snooze_minutes: int = Field(default=15, ge=5, le=120)


class TimeSkipPayload(BaseModel):
    hours: int = Field(ge=0, le=720)


class PushSubscriptionPayload(BaseModel):
    endpoint: str = Field(min_length=1, max_length=2000)
    keys: dict[str, str]
    user_agent: str = ""


class TtsSpeakPayload(BaseModel):
    text: str = Field(min_length=1, max_length=1000)
    lang: str = Field(default="te", pattern="^(te|en)$")


class QaClassifyPayload(BaseModel):
    question: str = Field(min_length=1, max_length=500)


class MealTimesPayload(BaseModel):
    morning: str = "08:00"
    afternoon: str = "13:00"
    night: str = "20:00"
    before_offset_min: int = Field(default=-30, ge=-120, le=0)
    after_offset_min: int = Field(default=30, ge=0, le=120)


class SettingsPayload(BaseModel):
    lang: str = Field(default="te", pattern="^(te|en)$")
    voice_speed: float = Field(default=0.9, ge=0.5, le=1.6)
    text_size: str = Field(default="normal", pattern="^(normal|large|xlarge)$")
    high_contrast: bool = False
    reduced_motion: bool = False
    meal_times: MealTimesPayload = Field(default_factory=MealTimesPayload)
    reader_mode: str = Field(default="auto", pattern="^(auto|local_only|gemini|ollama|paddle|tesseract)$")
    cloud_consent: bool = False
    missed_window_minutes: int = Field(default=120, ge=15, le=480)
    refill_lead_days: int = Field(default=3, ge=1, le=14)
    demo_clock_offset_hours: int = Field(default=0, ge=0, le=720)


def create_app(settings: Settings | None = None, reader_overrides: dict[str, Any] | None = None) -> FastAPI:
    cfg = settings or get_settings()
    engine, session_factory = create_session_factory(cfg.database_url)
    image_store = EncryptedImageStore(cfg.image_dir_path, cfg.image_encryption_key)
    catalog = MedicineCatalog()

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        Base.metadata.create_all(bind=engine)
        scheduler = start_scheduler(session_factory, cfg)
        yield
        scheduler.shutdown(wait=False)
        engine.dispose()

    app = FastAPI(
        title="SwasthyaVaani Prescription API",
        version="0.2.0",
        description="Local-first PWA backend for prescription preprocessing, pluggable OCR/VLM reading, and Web Push reminders.",
        lifespan=lifespan,
    )

    app.state.settings = cfg
    app.state.session_factory = session_factory
    app.state.image_store = image_store
    app.state.catalog = catalog
    app.state.reader_overrides = reader_overrides

    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origin_list,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
        allow_headers=["Content-Type"],
    )

    rate_buckets: dict[str, list[float]] = defaultdict(list)
    preprocess_cache: dict[str, list[ProcessedPage]] = {}

    @app.middleware("http")
    async def security_and_rate_limit(request: Request, call_next: Any) -> Response:
        if request.url.path.startswith("/api/prescriptions/") or request.url.path.startswith("/api/push/"):
            client_ip = request.client.host if request.client else "unknown"
            now_ts = time.monotonic()
            recent = [ts for ts in rate_buckets[client_ip] if now_ts - ts < 60.0]
            if len(recent) >= 60:
                return Response(
                    content=json.dumps({"detail": "Rate limit exceeded. Please wait a minute."}),
                    status_code=429,
                    media_type="application/json",
                )
            recent.append(now_ts)
            rate_buckets[client_ip] = recent
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "no-referrer")
        return response

    def get_db() -> Any:
        yield from db_session_dep(app.state.session_factory)

    def ensure_settings_row(db: Session) -> UserSettings:
        row = db.get(UserSettings, 1)
        if row is None:
            row = UserSettings(id=1)
            db.add(row)
            db.commit()
            db.refresh(row)
        return row

    async def _collect_and_preprocess(files: list[UploadFile]) -> list[ProcessedPage]:
        if not files:
            raise HTTPException(
                status_code=400,
                detail={
                    "code": "no_files",
                    "message_en": "Please upload at least one image or PDF.",
                    "message_te": "దయచేసి కనీసం ఒక ఫోటో లేదా PDF అప్‌లోడ్ చేయండి.",
                },
            )
        all_raw_pages: list[bytes] = []
        hasher = hashlib.sha256()
        for f in files:
            raw = await f.read()
            hasher.update(raw)
            hasher.update(b"\x00")
            try:
                pages = validate_and_rasterize(
                    raw,
                    filename=f.filename or "upload",
                    content_type=f.content_type,
                    max_mb=cfg.max_upload_mb,
                    max_pages=cfg.max_pages_per_rx,
                )
            except UploadValidationError as exc:
                raise HTTPException(
                    status_code=400,
                    detail={"code": exc.code, "message_en": exc.message_en, "message_te": exc.message_te},
                ) from exc
            all_raw_pages.extend(pages)
            if len(all_raw_pages) > cfg.max_pages_per_rx:
                raise HTTPException(
                    status_code=400,
                    detail={
                        "code": "too_many_pages",
                        "message_en": f"Maximum {cfg.max_pages_per_rx} pages allowed per prescription.",
                        "message_te": f"ఒక్కో ప్రిస్క్రిప్షన్‌కు గరిష్టంగా {cfg.max_pages_per_rx} పేజీలు మాత్రమే అనుమతి.",
                    },
                )
        cache_key = hasher.hexdigest()
        if cache_key in preprocess_cache:
            return preprocess_cache[cache_key]
        processed = [preprocess_page(p, idx) for idx, p in enumerate(all_raw_pages)]
        if len(preprocess_cache) >= 12:
            preprocess_cache.pop(next(iter(preprocess_cache)))
        preprocess_cache[cache_key] = processed
        return processed

    @app.get("/api/health")
    def health(db: Session = Depends(get_db)) -> dict[str, Any]:
        db.execute(select(1))
        readers = app.state.reader_overrides or build_readers(cfg)
        return {
            "status": "ok",
            "local_only": cfg.local_only,
            "readers": {
                "gemini_configured": bool(cfg.gemini_api_key) and not cfg.local_only,
                "ollama_configured": bool(cfg.ollama_model),
                "primary_configured": cfg.primary_reader,
                "secondary_configured": cfg.secondary_reader,
                "available": [rid for rid, r in readers.items() if r.is_available()],
            },
            "flags": {
                "server_tts_enabled": cfg.server_tts_enabled,
                "intent_llm_enabled": cfg.intent_llm_enabled,
                "rephrase_llm_enabled": cfg.rephrase_llm_enabled,
            },
            "vapid_public_key": cfg.vapid_public_key,
        }

    @app.post("/api/prescriptions/preprocess")
    async def preprocess_prescription(files: list[UploadFile] = File(...)) -> dict[str, Any]:
        pages = await _collect_and_preprocess(files)
        return {
            "page_count": len(pages),
            "pages": [
                {
                    "page_index": p.page_index,
                    "quality_score": p.quality_score,
                    "retake_reasons": p.retake_reasons,
                    "width": p.width,
                    "height": p.height,
                    "deskew_angle": p.deskew_angle,
                    "preview_data_url": "data:image/png;base64," + base64.b64encode(p.thumb_png).decode("ascii"),
                }
                for p in pages
            ],
        }

    @app.post("/api/prescriptions/extract", response_model=ExtractionResult)
    async def extract_prescription(
        files: list[UploadFile] = File(...),
        consent_cloud: bool = Form(default=False),
        reader_mode: str = Form(default="auto"),
        db: Session = Depends(get_db),
    ) -> ExtractionResult:
        pages = await _collect_and_preprocess(files)
        processed_imgs = [p.processed_png for p in pages]

        effective_local_only = cfg.local_only or (not consent_cloud) or (reader_mode == "local_only")
        readers = app.state.reader_overrides or build_readers(
            cfg, override_mode="local_only" if effective_local_only else reader_mode
        )

        preferred_primary = cfg.primary_reader if reader_mode in ("auto", "local_only") else reader_mode
        if not effective_local_only and cfg.secondary_reader != preferred_primary:
            with ThreadPoolExecutor(max_workers=2) as pool:
                fut_p = pool.submit(
                    run_with_fallback, readers, preferred_primary, processed_imgs, effective_local_only
                )
                fut_s = pool.submit(
                    run_with_fallback,
                    readers,
                    cfg.secondary_reader,
                    processed_imgs,
                    effective_local_only,
                    {preferred_primary},
                )
                primary_res, prim_metrics, fb1 = fut_p.result()
                secondary_res, sec_metrics, fb2 = fut_s.result()
                if primary_res is not None and secondary_res is not None and secondary_res.reader_id == primary_res.reader_id:
                    secondary_res = None
        else:
            primary_res, prim_metrics, fb1 = run_with_fallback(
                readers, preferred_primary, processed_imgs, local_only=effective_local_only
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
            raise HTTPException(
                status_code=503,
                detail={
                    "code": "all_readers_unavailable",
                    "message_en": "No prescription reader is currently available. Please check reader config or use Demo mode.",
                    "message_te": "ప్రస్తుతం ప్రిస్క్రిప్షన్ రీడర్ అందుబాటులో లేదు. దయచేసి సెట్టింగ్స్ లేదా డెమో మోడ్ చూడండి.",
                },
            )

        # Active medicine names for duplicate awareness
        active_rows = db.execute(
            select(Medicine.prescription_id, Medicine.name)
            .join(Prescription, Prescription.id == Medicine.prescription_id)
            .where(Prescription.status == "active", Medicine.confirmed.is_(True))
        ).all()
        active_meds = [(str(r[0]), str(r[1])) for r in active_rows]

        header, medicines = build_consensus(
            primary_res.output,
            secondary_res.output if secondary_res else None,
            app.state.catalog,
            active_meds,
        )

        rx_id = f"rx_{uuid.uuid4().hex[:12]}"
        rx_row = Prescription(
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
        db.add(rx_row)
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

    @app.get("/api/prescriptions/{rx_id}/pages/{page_index}")
    def get_decrypted_page(rx_id: str, page_index: int, db: Session = Depends(get_db)) -> Response:
        page = db.scalar(
            select(PrescriptionPage).where(
                PrescriptionPage.prescription_id == rx_id,
                PrescriptionPage.page_index == page_index,
            )
        )
        if page is None:
            raise HTTPException(status_code=404, detail="Prescription page not found.")
        enc_path = Path(page.encrypted_image_path)
        if not enc_path.exists():
            raise HTTPException(status_code=404, detail="Encrypted page image missing.")
        raw_png = image_store.read_decrypted(enc_path)
        return Response(content=raw_png, media_type="image/png", headers={"Cache-Control": "no-store"})

    @app.post("/api/prescriptions/{rx_id}/confirm")
    def confirm_prescription(
        rx_id: str,
        payload: ConfirmPrescriptionPayload,
        db: Session = Depends(get_db),
    ) -> dict[str, Any]:
        rx = db.get(Prescription, rx_id)
        if rx is None:
            raise HTTPException(status_code=404, detail="Prescription not found.")

        rx.doctor = str(payload.doctor.value or "UNREADABLE")
        rx.clinic = str(payload.clinic.value or "")
        rx.prescribed_date = str(payload.date.value or "")
        rx.patient_name = str(payload.patient_name.value) if payload.patient_name.value else None
        rx.patient_age = str(payload.patient_age.value) if payload.patient_age.value else None
        rx.diagnosis = str(payload.diagnosis.value) if payload.diagnosis.value else None
        rx.title = rx.doctor if rx.doctor != "UNREADABLE" else "Prescription"
        rx.status = "active"

        existing_meds = {
            m.id: m for m in db.scalars(select(Medicine).where(Medicine.prescription_id == rx_id)).all()
        }
        now = datetime.now(timezone.utc)
        from app.parser.rules import parse_frequency

        confirmed_med_rows: list[Medicine] = []
        for m_in in payload.medicines:
            med_row = existing_meds.get(m_in.id)
            if med_row is None:
                if not m_in.id.startswith("med_manual_"):
                    raise HTTPException(status_code=400, detail=f"Unknown medicine id: {m_in.id}")
                med_row = Medicine(
                    id=m_in.id,
                    prescription_id=rx_id,
                    name=str(m_in.name.value),
                    strength=str(m_in.strength.value),
                    form=str(m_in.form.value),
                    dose=str(m_in.dose.value),
                    frequency_raw=str(m_in.frequency.value),
                    parsed_schedule_json="{}",
                    food_timing=str(m_in.food_timing.value),
                    duration_days=str(m_in.duration_days.value),
                    instructions=str(m_in.instructions.value or ""),
                    page_index=0,
                    source_line_index=len(confirmed_med_rows),
                    bbox_json=None,
                    confirmed=True,
                    confirmed_at=now,
                )
                db.add(med_row)
            med_row.name = str(m_in.name.value)
            med_row.strength = str(m_in.strength.value)
            med_row.form = str(m_in.form.value)
            med_row.dose = str(m_in.dose.value)
            med_row.frequency_raw = str(m_in.frequency.value)
            parsed_freq = parse_frequency(med_row.frequency_raw)
            med_row.parsed_schedule_json = json.dumps(
                {
                    "kind": parsed_freq.kind,
                    "morning": parsed_freq.morning,
                    "afternoon": parsed_freq.afternoon,
                    "night": parsed_freq.night,
                    "bedtime": parsed_freq.bedtime,
                    "interval_hours": parsed_freq.interval_hours,
                    "times_per_day": parsed_freq.times_per_day,
                    "is_sos": parsed_freq.is_sos,
                    "alternate_days": parsed_freq.alternate_days,
                    "weekly": parsed_freq.weekly,
                    "taper_steps": parsed_freq.taper_steps,
                    "normalized_label": parsed_freq.normalized_label,
                }
            )
            med_row.food_timing = str(m_in.food_timing.value)
            med_row.duration_days = str(m_in.duration_days.value)
            med_row.instructions = str(m_in.instructions.value or "")
            med_row.confirmed = True
            med_row.confirmed_at = now
            confirmed_med_rows.append(med_row)

        db.commit()
        settings_row = ensure_settings_row(db)
        start_d = date.fromisoformat(payload.start_date) if payload.start_date else None
        db.execute(delete(Reminder).where(Reminder.prescription_id == rx_id))
        rem_rows = build_reminders_for_prescription(
            rx, confirmed_med_rows, settings_row, start_date=start_d, tz_name=payload.timezone
        )
        for r in rem_rows:
            db.add(r)
        db.commit()
        return {
            "prescription_id": rx_id,
            "status": "active",
            "confirmed_medicines": len(payload.medicines),
            "scheduled_reminders": len(rem_rows),
        }

    @app.get("/api/prescriptions")
    def list_prescriptions(
        q: str = Query(default="", max_length=100),
        status: str = Query(default="all", pattern="^(all|active|archived|draft_unconfirmed)$"),
        db: Session = Depends(get_db),
    ) -> dict[str, Any]:
        stmt = select(Prescription).order_by(Prescription.created_at.desc())
        if status != "all":
            stmt = stmt.where(Prescription.status == status)
        rows = db.scalars(stmt).all()
        q_low = q.strip().lower()
        items: list[dict[str, Any]] = []
        active_med_map: dict[str, list[str]] = {}
        for rx_row in rows:
            meds = db.scalars(select(Medicine).where(Medicine.prescription_id == rx_row.id)).all()
            if rx_row.status == "active":
                for m in meds:
                    active_med_map.setdefault(m.name.lower(), []).append(rx_row.id)
            haystack = " ".join([rx_row.doctor, rx_row.clinic, rx_row.prescribed_date, *[m.name for m in meds]]).lower()
            if q_low and q_low not in haystack:
                continue
            pages = db.scalars(select(PrescriptionPage).where(PrescriptionPage.prescription_id == rx_row.id)).all()
            items.append(
                {
                    "id": rx_row.id,
                    "title": rx_row.title,
                    "doctor": rx_row.doctor,
                    "clinic": rx_row.clinic,
                    "date": rx_row.prescribed_date,
                    "status": rx_row.status,
                    "page_count": len(pages),
                    "medicines": [
                        {
                            "id": m.id,
                            "name": m.name,
                            "strength": m.strength,
                            "form": m.form,
                            "frequency": m.frequency_raw,
                            "food_timing": m.food_timing,
                            "duration_days": m.duration_days,
                            "confirmed": m.confirmed,
                        }
                        for m in meds
                    ],
                }
            )
        overlaps = [name for name, rx_ids in active_med_map.items() if len(set(rx_ids)) > 1]
        return {"prescriptions": items, "overlap_medicines": overlaps}

    @app.get("/api/prescriptions/{rx_id}")
    def get_prescription_detail(rx_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
        rx_row = db.get(Prescription, rx_id)
        if rx_row is None:
            raise HTTPException(status_code=404, detail="Prescription not found.")
        meds = db.scalars(select(Medicine).where(Medicine.prescription_id == rx_id)).all()
        pages = db.scalars(select(PrescriptionPage).where(PrescriptionPage.prescription_id == rx_id)).all()
        return {
            "id": rx_row.id,
            "doctor": rx_row.doctor,
            "clinic": rx_row.clinic,
            "date": rx_row.prescribed_date,
            "status": rx_row.status,
            "page_count": len(pages),
            "medicines": [
                {
                    "id": m.id,
                    "name": m.name,
                    "strength": m.strength,
                    "form": m.form,
                    "dose": m.dose,
                    "frequency": m.frequency_raw,
                    "food_timing": m.food_timing,
                    "duration_days": m.duration_days,
                    "confirmed": m.confirmed,
                }
                for m in meds
            ],
        }

    @app.patch("/api/prescriptions/{rx_id}")
    def update_prescription(
        rx_id: str,
        payload: UpdatePrescriptionPayload,
        db: Session = Depends(get_db),
    ) -> dict[str, Any]:
        rx_row = db.get(Prescription, rx_id)
        if rx_row is None:
            raise HTTPException(status_code=404, detail="Prescription not found.")
        if payload.doctor is not None:
            rx_row.doctor = payload.doctor
            rx_row.title = payload.doctor
        if payload.clinic is not None:
            rx_row.clinic = payload.clinic
        if payload.date is not None:
            rx_row.prescribed_date = payload.date
        if payload.status is not None:
            rx_row.status = payload.status
        db.commit()
        return {"id": rx_row.id, "status": rx_row.status, "doctor": rx_row.doctor}

    @app.delete("/api/prescriptions/{rx_id}")
    def delete_prescription(rx_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
        rx_row = db.get(Prescription, rx_id)
        if rx_row is None:
            raise HTTPException(status_code=404, detail="Prescription not found.")
        pages = db.scalars(select(PrescriptionPage).where(PrescriptionPage.prescription_id == rx_id)).all()
        for p in pages:
            for path_str in (p.encrypted_image_path, p.encrypted_thumb_path):
                if path_str:
                    Path(path_str).unlink(missing_ok=True)
        db.execute(delete(Reminder).where(Reminder.prescription_id == rx_id))
        db.delete(rx_row)
        db.commit()
        return {"deleted": True, "id": rx_id}

    @app.get("/api/reminders")
    def get_reminders(db: Session = Depends(get_db)) -> dict[str, Any]:
        s_row = ensure_settings_row(db)
        virtual_now = datetime.now(timezone.utc) + timedelta(hours=s_row.demo_clock_offset_hours)
        rems = db.scalars(select(Reminder)).all()
        active_meds = db.scalars(
            select(Medicine)
            .join(Prescription, Prescription.id == Medicine.prescription_id)
            .where(Prescription.status == "active", Medicine.confirmed.is_(True))
        ).all()
        evaluated = evaluate_missed_and_course(
            rems,
            active_meds,
            virtual_now,
            missed_window_minutes=s_row.missed_window_minutes,
            refill_lead_days=s_row.refill_lead_days,
        )
        if evaluated["changed"]:
            db.commit()
        sos_meds = [
            {"id": m.id, "name": m.name, "strength": m.strength, "dose": m.dose}
            for m in active_meds
            if json.loads(m.parsed_schedule_json or "{}").get("is_sos")
        ]
        return {
            "virtual_now_utc": virtual_now.isoformat(),
            "demo_clock_offset_hours": s_row.demo_clock_offset_hours,
            "summary": evaluated["summary"],
            "course_complete": evaluated["course_complete"],
            "refill_prompts": evaluated["refill_prompts"],
            "groups": evaluated["groups"],
            "sos_medicines": sos_meds,
        }

    @app.post("/api/reminders/{group_id}/respond")
    def respond_to_reminder(
        group_id: str,
        payload: ReminderRespondPayload,
        db: Session = Depends(get_db),
    ) -> dict[str, Any]:
        s_row = ensure_settings_row(db)
        now = datetime.now(timezone.utc) + timedelta(hours=s_row.demo_clock_offset_hours)
        if payload.action == "sos_log":
            if not payload.medicine_id:
                raise HTTPException(status_code=400, detail="medicine_id required for sos_log")
            med = db.get(Medicine, payload.medicine_id)
            if med is None:
                raise HTTPException(status_code=404, detail="Medicine not found")
            row = Reminder(
                id=f"rem_{uuid.uuid4().hex[:12]}",
                medicine_id=med.id,
                prescription_id=med.prescription_id,
                scheduled_at_utc=now,
                local_time_hhmm=now.strftime("%H:%M"),
                timezone="UTC",
                group_key=f"sos-{now.isoformat()}",
                status="taken",
                responded_at=now,
                response_source=payload.source,
            )
            db.add(row)
            db.commit()
            return {"recorded": True, "action": "sos_log", "medicine": med.name}

        rows = db.scalars(select(Reminder).where(Reminder.group_key == group_id)).all()
        if not rows:
            raise HTTPException(status_code=404, detail="Reminder group not found.")
        for r in rows:
            if payload.action == "taken":
                r.status = "taken"
                r.responded_at = now
                r.response_source = payload.source
            elif payload.action == "skip":
                r.status = "skipped"
                r.responded_at = now
                r.response_source = payload.source
            elif payload.action == "snooze":
                r.status = "snoozed"
                r.snoozed_until_utc = now + timedelta(minutes=payload.snooze_minutes)
                r.response_source = payload.source
        db.commit()
        return {"updated": len(rows), "group_id": group_id, "action": payload.action}

    @app.post("/api/demo/time-skip")
    def demo_time_skip(payload: TimeSkipPayload, db: Session = Depends(get_db)) -> dict[str, Any]:
        s_row = ensure_settings_row(db)
        s_row.demo_clock_offset_hours = payload.hours
        db.commit()
        return get_reminders(db)

    @app.post("/api/push/subscribe")
    def subscribe_push(payload: PushSubscriptionPayload, db: Session = Depends(get_db)) -> dict[str, Any]:
        existing = db.scalar(select(PushSubscription).where(PushSubscription.endpoint == payload.endpoint))
        p256dh = payload.keys.get("p256dh", "")
        auth = payload.keys.get("auth", "")
        if not p256dh or not auth:
            raise HTTPException(status_code=400, detail="Missing p256dh/auth subscription keys.")
        if existing:
            existing.p256dh = p256dh
            existing.auth = auth
            existing.last_seen_at = datetime.now(timezone.utc)
        else:
            db.add(
                PushSubscription(
                    id=f"sub_{uuid.uuid4().hex[:12]}",
                    endpoint=payload.endpoint,
                    p256dh=p256dh,
                    auth=auth,
                    user_agent=payload.user_agent[:300],
                )
            )
        db.commit()
        return {"subscribed": True}

    @app.delete("/api/push/subscribe")
    def unsubscribe_push(endpoint: str = Query(...), db: Session = Depends(get_db)) -> dict[str, Any]:
        db.execute(delete(PushSubscription).where(PushSubscription.endpoint == endpoint))
        db.commit()
        return {"unsubscribed": True}

    @app.post("/api/push/test")
    def send_test_push(db: Session = Depends(get_db)) -> dict[str, Any]:
        subs = db.scalars(select(PushSubscription)).all()
        sent = 0
        for sub in subs:
            ok = send_web_push_payload(
                sub,
                {
                    "title": "SwasthyaVaani · స్వాస్థ్యవాణి",
                    "body": "ఇప్పుడు Paracetamol వేసుకునే సమయం — వేసుకున్నారా?",
                    "groupId": "test-push",
                    "url": "/?reminder=test-push",
                },
                cfg,
            )
            if ok:
                sent += 1
        return {"subscriptions": len(subs), "sent": sent}

    @app.post("/api/tts/speak")
    def server_tts_speak(payload: TtsSpeakPayload) -> Response:
        if not cfg.server_tts_enabled:
            raise HTTPException(
                status_code=501,
                detail="Server TTS (Piper/Edge) is disabled; set SERVER_TTS_ENABLED=true to enable.",
            )
        from app.tts.engine import TtsUnavailableError, synthesize_speech

        tts_dir = cfg.image_dir_path.parent / "tts_voices"
        try:
            audio_bytes, media_type = synthesize_speech(
                text=payload.text,
                lang=payload.lang,
                local_only=cfg.local_only,
                tts_dir=tts_dir,
            )
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        except TtsUnavailableError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        return Response(content=audio_bytes, media_type=media_type)

    @app.post("/api/qa/classify-intent")
    def qa_classify_intent(payload: QaClassifyPayload) -> dict[str, str]:
        if not cfg.intent_llm_enabled or cfg.local_only:
            raise HTTPException(
                status_code=501,
                detail="Optional LLM intent classifier is disabled; deterministic rule/dialect detection is active.",
            )
        # Restricted strictly to the QaIntent enum; never generates answer text
        _ = payload
        raise HTTPException(status_code=503, detail="Intent classifier runtime not configured.")

    @app.get("/api/admin/metrics")
    def admin_metrics(db: Session = Depends(get_db)) -> dict[str, Any]:
        rows = db.execute(
            select(
                ReaderMetric.reader_id,
                func.count(ReaderMetric.id),
                func.avg(ReaderMetric.latency_ms),
                func.sum(ReaderMetric.success.cast(func.count().type)),
            ).group_by(ReaderMetric.reader_id)
        ).all()
        summary = []
        for reader_id, total, avg_ms, ok_count in rows:
            tot = int(total or 0)
            okc = int(ok_count or 0)
            summary.append(
                {
                    "reader_id": reader_id,
                    "calls": tot,
                    "success_count": okc,
                    "failure_count": max(0, tot - okc),
                    "avg_latency_ms": round(float(avg_ms or 0.0), 1),
                }
            )
        return {"readers": summary}

    @app.get("/api/settings", response_model=SettingsPayload)
    def get_user_settings(db: Session = Depends(get_db)) -> SettingsPayload:
        row = ensure_settings_row(db)
        meal_times = MealTimesPayload.model_validate(json.loads(row.meal_times_json))
        return SettingsPayload(
            lang=row.lang,
            voice_speed=row.voice_speed,
            text_size=row.text_size,
            high_contrast=row.high_contrast,
            reduced_motion=row.reduced_motion,
            meal_times=meal_times,
            reader_mode=row.reader_mode,
            cloud_consent=row.cloud_consent,
            missed_window_minutes=row.missed_window_minutes,
            refill_lead_days=row.refill_lead_days,
            demo_clock_offset_hours=row.demo_clock_offset_hours,
        )

    @app.put("/api/settings", response_model=SettingsPayload)
    def put_user_settings(payload: SettingsPayload, db: Session = Depends(get_db)) -> SettingsPayload:
        row = ensure_settings_row(db)
        row.lang = payload.lang
        row.voice_speed = payload.voice_speed
        row.text_size = payload.text_size
        row.high_contrast = payload.high_contrast
        row.reduced_motion = payload.reduced_motion
        row.meal_times_json = payload.meal_times.model_dump_json()
        row.reader_mode = payload.reader_mode
        row.cloud_consent = payload.cloud_consent if not cfg.local_only else False
        row.missed_window_minutes = payload.missed_window_minutes
        row.refill_lead_days = payload.refill_lead_days
        row.demo_clock_offset_hours = payload.demo_clock_offset_hours
        db.commit()
        return get_user_settings(db)

    @app.get("/api/privacy/export")
    def export_privacy_data(db: Session = Depends(get_db)) -> dict[str, Any]:
        prescriptions = db.scalars(select(Prescription)).all()
        medicines = db.scalars(select(Medicine)).all()
        reminders = db.scalars(select(Reminder)).all()
        return {
            "prescriptions": [
                {
                    "id": p.id,
                    "title": p.title,
                    "doctor": p.doctor,
                    "clinic": p.clinic,
                    "prescribed_date": p.prescribed_date,
                    "status": p.status,
                }
                for p in prescriptions
            ],
            "medicines": [
                {
                    "id": m.id,
                    "prescription_id": m.prescription_id,
                    "name": m.name,
                    "strength": m.strength,
                    "form": m.form,
                    "frequency_raw": m.frequency_raw,
                    "confirmed": m.confirmed,
                }
                for m in medicines
            ],
            "reminders": [
                {
                    "id": r.id,
                    "medicine_id": r.medicine_id,
                    "local_time_hhmm": r.local_time_hhmm,
                    "status": r.status,
                }
                for r in reminders
            ],
        }

    @app.delete("/api/privacy/all")
    def delete_all_privacy_data(db: Session = Depends(get_db)) -> dict[str, Any]:
        db.execute(delete(Reminder))
        db.execute(delete(Medicine))
        db.execute(delete(PrescriptionPage))
        db.execute(delete(Prescription))
        db.execute(delete(PushSubscription))
        db.execute(delete(ReaderMetric))
        db.execute(delete(UserSettings))
        db.commit()
        removed_images = image_store.wipe_all()
        return {"deleted": True, "removed_encrypted_images": removed_images}

    return app


app = create_app()
