import base64
from collections import defaultdict
from contextlib import asynccontextmanager
from datetime import date, datetime, timedelta, timezone
import hashlib
import json
import logging
from pathlib import Path
import time
from typing import Any
import uuid

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Query, Request, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.db.health import describe_database_problem, raise_open_file_limit
from app.db.models import (
    Base,
    ConsentRecord,
    Medicine,
    Prescription,
    PrescriptionPage,
    PushSubscription,
    ReaderMetric,
    Reminder,
    UserSettings,
    VoiceWebhookEvent,
)
from app.db.session import create_session_factory, db_session_dep
from app.parser.rules import MedicineCatalog
from app.prescription.extract_service import AllReadersUnavailableError, run_prescription_extraction
from app.readers.registry import build_readers
from app.readers.schema import ExtractionResult
from app.rx_ask import build_ask_router
from app.scheduler.engine import build_reminders_for_prescription, evaluate_missed_and_course
from app.scheduler.push_worker import send_web_push_payload, start_scheduler
from app.security.crypto import EncryptedImageStore
from app.triage_ai.router import build_triage_router, service_from_settings
from app.triage_ai.service import TriageAiService
from app.vision.preprocessor import ProcessedPage, UploadValidationError, preprocess_page, validate_and_rasterize
from app.voice.edesy_webhook import (
    WebhookSignatureError,
    event_storage_id,
    parse_edesy_webhook_event,
    patient_from_event,
    summarize_edesy_event,
    verify_edesy_webhook_bearer,
    verify_edesy_webhook_signature,
)
from app.voice.guidance import build_voice_guidance
from app.whatsapp.cloud import (
    WhatsAppWebhookError,
    iter_inbound_messages,
    verify_signature,
    verify_subscription,
    whatsapp_configured,
)
from app.whatsapp.inbound import handle_inbound_message


log = logging.getLogger("swasthyavaani")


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


class VoiceTriagePayload(BaseModel):
    lang: str = Field(default="te", pattern="^(te|en)$")
    transcript: str = Field(min_length=1, max_length=2000)
    patient: str = Field(default="self", pattern="^(self|child|elderly|pregnant)$")








def create_app(
    settings: Settings | None = None,
    reader_overrides: dict[str, Any] | None = None,
    triage_ai: TriageAiService | None = None,
) -> FastAPI:
    cfg = settings or get_settings()
    raise_open_file_limit()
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
    app.include_router(build_triage_router(cfg, triage_ai))
    app.include_router(build_ask_router(cfg, triage_ai or service_from_settings(cfg)[0]))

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

    @app.exception_handler(OperationalError)
    def database_problem(_request: Request, exc: OperationalError) -> JSONResponse:
        # exc.orig only: the full error would print the prescription details into the log
        log.error("Database problem: %s | %s", exc.orig, describe_database_problem(cfg.database_url))
        return JSONResponse(
            status_code=503,
            content={
                "detail": {
                    "code": "database_unavailable",
                    "message_en": "Could not save on this device right now. Please try again.",
                    "message_te": "ఇప్పుడు సేవ్ చేయలేకపోయాం. దయచేసి మళ్లీ ప్రయత్నించండి.",
                }
            },
        )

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
                "server_tts_enabled": cfg.server_tts_enabled or cfg.sarvam_active,
                # True: use the server voice first, the device voice only as a fallback
                "server_tts_preferred": cfg.sarvam_active,
            },
            "vapid_public_key": cfg.vapid_public_key,
        }

    def _persist_voice_webhook(db: Session, event: dict[str, Any], summary: dict[str, Any], raw: bytes) -> str:
        row_id = event_storage_id(event, summary)
        existing = db.get(VoiceWebhookEvent, row_id)
        if existing is not None:
            return row_id
        agent_raw = summary.get("agent_id")
        agent_id = int(agent_raw) if isinstance(agent_raw, int) else None
        if agent_id is None and isinstance(agent_raw, str) and agent_raw.isdigit():
            agent_id = int(agent_raw)
        row = VoiceWebhookEvent(
            id=row_id,
            external_event_id=str(summary.get("event_id")) if summary.get("event_id") else None,
            event_type=str(summary.get("type") or "unknown"),
            agent_id=agent_id,
            conversation_id=(
                str(summary["conversation_id"]) if summary.get("conversation_id") is not None else None
            ),
            disposition=str(summary["disposition"]) if summary.get("disposition") else None,
            duration_seconds=summary.get("call_duration")
            if isinstance(summary.get("call_duration"), int)
            else None,
            transcript=summary.get("transcript") if isinstance(summary.get("transcript"), str) else None,
            summary=summary.get("summary") if isinstance(summary.get("summary"), str) else None,
            payload_json=raw.decode("utf-8", errors="replace"),
        )
        db.add(row)
        db.commit()
        return row_id

    @app.post("/api/webhooks/edesy")
    async def edesy_voice_webhook(
        request: Request,
        db: Session = Depends(get_db),
        x_webhook_signature: str | None = Header(default=None, alias="X-Webhook-Signature"),
        authorization: str | None = Header(default=None),
    ) -> dict[str, Any]:
        if not cfg.edesy_webhook_secret and not cfg.edesy_webhook_bearer and not cfg.edesy_webhook_allow_unsigned:
            raise HTTPException(
                status_code=503,
                detail="Set EDESY_WEBHOOK_SECRET, EDESY_WEBHOOK_BEARER, or EDESY_WEBHOOK_ALLOW_UNSIGNED.",
            )
        raw = await request.body()
        authenticated = False
        try:
            if cfg.edesy_webhook_bearer and authorization:
                verify_edesy_webhook_bearer(authorization, cfg.edesy_webhook_bearer)
                authenticated = True
            elif cfg.edesy_webhook_secret and x_webhook_signature:
                verify_edesy_webhook_signature(
                    raw,
                    x_webhook_signature,
                    cfg.edesy_webhook_secret,
                    tolerance_seconds=cfg.edesy_webhook_tolerance_seconds,
                )
                authenticated = True
            elif cfg.edesy_webhook_allow_unsigned and not authorization and not x_webhook_signature:
                authenticated = True
            if not authenticated:
                raise WebhookSignatureError("Missing Authorization or X-Webhook-Signature header")
            event = parse_edesy_webhook_event(raw)
        except WebhookSignatureError as exc:
            raise HTTPException(status_code=401, detail=str(exc)) from exc

        summary = summarize_edesy_event(event)
        stored_id = _persist_voice_webhook(db, event, summary, raw)
        log.info(
            "edesy webhook stored=%s type=%s agent=%s",
            stored_id,
            summary.get("type"),
            summary.get("agent_id"),
        )
        return {"ok": True, "stored_id": stored_id, **summary}

    @app.get("/api/voice/call-events")
    def list_voice_call_events(
        db: Session = Depends(get_db),
        agent_id: int | None = Query(default=None),
        limit: int = Query(default=20, ge=1, le=100),
    ) -> dict[str, Any]:
        q = select(VoiceWebhookEvent).order_by(VoiceWebhookEvent.created_at.desc()).limit(limit)
        if agent_id is not None:
            q = q.where(VoiceWebhookEvent.agent_id == agent_id)
        rows = db.execute(q).scalars().all()
        return {
            "events": [
                {
                    "id": r.id,
                    "event_type": r.event_type,
                    "agent_id": r.agent_id,
                    "conversation_id": r.conversation_id,
                    "disposition": r.disposition,
                    "duration_seconds": r.duration_seconds,
                    "transcript": r.transcript,
                    "summary": r.summary,
                    "created_at": r.created_at.isoformat(),
                }
                for r in rows
            ],
            "count": len(rows),
        }

    @app.get("/api/voice/call-events/{event_id}")
    def get_voice_call_event(event_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
        row = db.get(VoiceWebhookEvent, event_id)
        if row is None:
            raise HTTPException(status_code=404, detail="Event not found")
        return {
            "id": row.id,
            "event_type": row.event_type,
            "agent_id": row.agent_id,
            "conversation_id": row.conversation_id,
            "disposition": row.disposition,
            "duration_seconds": row.duration_seconds,
            "transcript": row.transcript,
            "summary": row.summary,
            "created_at": row.created_at.isoformat(),
            "payload": json.loads(row.payload_json),
        }

    @app.post("/api/voice/call-events/{event_id}/guidance")
    def guidance_for_stored_call(event_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
        row = db.get(VoiceWebhookEvent, event_id)
        if row is None:
            raise HTTPException(status_code=404, detail="Event not found")
        if not row.transcript:
            raise HTTPException(status_code=400, detail="No transcript on this event")
        event = json.loads(row.payload_json)
        return build_voice_guidance(
            cfg,
            transcript=row.transcript,
            patient=patient_from_event(event if isinstance(event, dict) else {}),
            lang="te",
            triage_ai=triage_ai,
        )

    @app.post("/api/voice/triage")
    def voice_triage(payload: VoiceTriagePayload) -> dict[str, Any]:
        log.info(
            "voice/triage tool hit patient=%s transcript_chars=%s",
            payload.patient,
            len(payload.transcript),
        )
        return build_voice_guidance(
            cfg,
            transcript=payload.transcript,
            patient=payload.patient,
            lang=payload.lang,
            triage_ai=triage_ai,
        )

    @app.get("/api/voice/demo-status")
    def voice_demo_status(db: Session = Depends(get_db)) -> dict[str, Any]:
        ai, ai_reason = service_from_settings(cfg)
        recent = (
            db.execute(select(VoiceWebhookEvent).order_by(VoiceWebhookEvent.created_at.desc()).limit(3)).scalars().all()
        )
        return {
            "ready": bool(cfg.edesy_webhook_bearer or cfg.edesy_webhook_secret or cfg.edesy_webhook_allow_unsigned),
            "webhook_path": "/api/webhooks/edesy",
            "triage_tool_path": "/api/voice/triage",
            "auth": {
                "bearer_configured": bool(cfg.edesy_webhook_bearer),
                "hmac_configured": bool(cfg.edesy_webhook_secret),
                "allow_unsigned_agent_webhook": cfg.edesy_webhook_allow_unsigned,
            },
            "triage_ai": {"enabled": ai is not None, "reason_if_off": ai_reason or None},
            "recent_call_events": len(recent),
        }

    @app.get("/api/webhooks/whatsapp")
    async def whatsapp_webhook_verify(
        hub_mode: str | None = Query(default=None, alias="hub.mode"),
        hub_verify_token: str | None = Query(default=None, alias="hub.verify_token"),
        hub_challenge: str | None = Query(default=None, alias="hub.challenge"),
    ) -> Response:
        try:
            challenge = verify_subscription(
                mode=hub_mode,
                token=hub_verify_token,
                challenge=hub_challenge,
                expected_verify_token=cfg.whatsapp_verify_token,
            )
        except WhatsAppWebhookError as exc:
            raise HTTPException(status_code=403, detail=str(exc)) from exc
        return Response(content=challenge, media_type="text/plain")

    @app.post("/api/webhooks/whatsapp")
    async def whatsapp_webhook_inbound(
        request: Request,
        db: Session = Depends(get_db),
        x_hub_signature_256: str | None = Header(default=None, alias="X-Hub-Signature-256"),
    ) -> dict[str, str]:
        raw = await request.body()
        try:
            verify_signature(raw, x_hub_signature_256, cfg.whatsapp_app_secret)
            payload = json.loads(raw)
        except json.JSONDecodeError as exc:
            raise HTTPException(status_code=400, detail="Invalid JSON") from exc
        except WhatsAppWebhookError as exc:
            raise HTTPException(status_code=401, detail=str(exc)) from exc

        if not isinstance(payload, dict):
            return {"status": "ignored"}

        readers = app.state.reader_overrides or build_readers(cfg)
        for msg in iter_inbound_messages(payload):
            try:
                await handle_inbound_message(
                    cfg,
                    db,
                    image_store,
                    catalog,
                    readers,
                    triage_ai,
                    msg,
                )
            except WhatsAppWebhookError as exc:
                log.warning("whatsapp inbound failed: %s", exc)

        return {"status": "ok"}

    @app.get("/api/whatsapp/status")
    def whatsapp_status() -> dict[str, Any]:
        return {
            "webhook_path": "/api/webhooks/whatsapp",
            "configured": whatsapp_configured(cfg),
            "verify_token_set": bool(cfg.whatsapp_verify_token.strip()),
            "app_secret_set": bool(cfg.whatsapp_app_secret.strip()),
            "phone_number_id": cfg.whatsapp_phone_number_id or None,
            "api_version": cfg.whatsapp_api_version,
            "default_lang": cfg.whatsapp_default_lang,
            "webhook_fields_required": ["messages"],
            "capabilities": ["text_triage", "pdf_prescription", "image_prescription", "rx_followup_qa"],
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
        consent_store: bool = Form(default=False),
        consent_cloud: bool = Form(default=False),
        reader_mode: str = Form(default="auto"),
        db: Session = Depends(get_db),
    ) -> ExtractionResult:
        if not consent_store:
            raise HTTPException(
                status_code=400,
                detail={
                    "code": "consent_required",
                    "message_en": "Please agree to saving the prescription first.",
                    "message_te": "ముందుగా చీటీని భద్రపరచడానికి ఒప్పుకోండి.",
                },
            )
        pages = await _collect_and_preprocess(files)
        readers = app.state.reader_overrides or build_readers(cfg)
        try:
            return run_prescription_extraction(
                cfg=cfg,
                db=db,
                image_store=image_store,
                catalog=catalog,
                reader_overrides=readers,
                pages=pages,
                consent_store=consent_store,
                consent_cloud=consent_cloud,
                reader_mode=reader_mode,
            )
        except AllReadersUnavailableError as exc:
            raise HTTPException(
                status_code=503,
                detail={
                    "code": "all_readers_unavailable",
                    "message_en": "No prescription reader is currently available. Please check reader config or use Demo mode.",
                    "message_te": "ప్రస్తుతం ప్రిస్క్రిప్షన్ రీడర్ అందుబాటులో లేదు. దయచేసి సెట్టింగ్స్ లేదా డెమో మోడ్ చూడండి.",
                },
            ) from exc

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
                    "diagnosis": rx_row.diagnosis,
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
                            "parsed_schedule": json.loads(m.parsed_schedule_json or "{}"),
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

    @app.delete("/api/prescriptions/{rx_id}")
    def delete_prescription(rx_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
        """Removes one prescription for good: photos, medicines, reminders and the consent record."""
        if db.get(Prescription, rx_id) is None:
            raise HTTPException(status_code=404, detail="Prescription not found.")
        pages = db.scalars(select(PrescriptionPage).where(PrescriptionPage.prescription_id == rx_id)).all()
        paths = [p for page in pages for p in (page.encrypted_image_path, page.encrypted_thumb_path) if p]
        for model in (Reminder, Medicine, PrescriptionPage, ConsentRecord):
            db.execute(delete(model).where(model.prescription_id == rx_id))
        db.execute(delete(Prescription).where(Prescription.id == rx_id))
        db.commit()
        for path in paths:
            Path(path).unlink(missing_ok=True)
        return {"deleted": True}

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
        text = payload.text.strip()
        if cfg.sarvam_active and text:
            from app.tts.engine import TtsUnavailableError as VoiceError
            from app.tts.sarvam import synthesize_sarvam

            speaker = cfg.sarvam_speaker_te if payload.lang == "te" else cfg.sarvam_speaker_en
            try:
                audio = synthesize_sarvam(text, payload.lang, cfg.sarvam_api_key.strip(), speaker)
                return Response(content=audio, media_type="audio/mpeg")
            except VoiceError as exc:
                if not cfg.server_tts_enabled:
                    raise HTTPException(status_code=503, detail=str(exc)) from exc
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

    @app.delete("/api/privacy/all")
    def delete_all_privacy_data(db: Session = Depends(get_db)) -> dict[str, Any]:
        db.execute(delete(Reminder))
        db.execute(delete(Medicine))
        db.execute(delete(PrescriptionPage))
        db.execute(delete(ConsentRecord))
        db.execute(delete(Prescription))
        db.execute(delete(PushSubscription))
        db.execute(delete(ReaderMetric))
        db.execute(delete(UserSettings))
        db.commit()
        removed_images = image_store.wipe_all()
        return {"deleted": True, "removed_encrypted_images": removed_images}

    return app


app = create_app()
