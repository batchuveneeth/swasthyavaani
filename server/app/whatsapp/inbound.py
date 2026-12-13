from __future__ import annotations

import asyncio
import logging
from typing import Any

from sqlalchemy.orm import Session

from app.config import Settings
from app.parser.rules import MedicineCatalog
from app.security.crypto import EncryptedImageStore
from app.triage_ai.service import TriageAiService
from app.vision.preprocessor import UploadValidationError
from app.voice.guidance import build_voice_guidance
from app.whatsapp.cloud import WhatsAppWebhookError, download_media, send_text_message
from app.whatsapp.display import detect_reply_lang, wrap_whatsapp_message
from app.whatsapp.extract import extract_prescription_from_bytes
from app.whatsapp.session import answer_from_prescription, get_session, is_symptom_triage_intent

logger = logging.getLogger(__name__)

_PDF_MIMES = frozenset({"application/pdf", "application/x-pdf"})


async def handle_inbound_message(
    cfg: Settings,
    db: Session,
    image_store: EncryptedImageStore,
    catalog: MedicineCatalog,
    reader_overrides: dict[str, Any] | None,
    triage_ai: TriageAiService | None,
    msg: dict[str, Any],
) -> None:
    wa_from = str(msg["from"])
    mtype = msg.get("type")

    if mtype in ("document", "image"):
        media_id = str(msg.get("media_id") or "")
        filename = str(msg.get("filename") or "upload")
        await send_text_message(
            cfg,
            to_wa_id=wa_from,
            body="📄 Got your file — reading now… | ఫైల్ వచ్చింది — చదివేస్తున్నాము…",
        )
        try:
            data, mime = await download_media(cfg, media_id)
        except WhatsAppWebhookError as exc:
            await send_text_message(
                cfg,
                to_wa_id=wa_from,
                body=wrap_whatsapp_message(f"Could not download file: {exc}"),
            )
            return
        if mtype == "document" and mime not in _PDF_MIMES and not filename.lower().endswith(".pdf"):
            await send_text_message(
                cfg,
                to_wa_id=wa_from,
                body=wrap_whatsapp_message(
                    "Please send a prescription PDF or a clear photo.\nదయచేసి PDF లేదా స్పష్టమైన ఫోటో పంపండి."
                ),
            )
            return
        loop = asyncio.get_event_loop()

        def _run_extract() -> tuple[str, str]:
            return extract_prescription_from_bytes(
                cfg,
                db,
                image_store,
                catalog,
                reader_overrides,
                data,
                filename=filename,
                content_type=mime,
            )

        try:
            rx_id, reply = await loop.run_in_executor(None, _run_extract)
        except UploadValidationError as exc:
            te = exc.message_te
            en = exc.message_en
            await send_text_message(cfg, to_wa_id=wa_from, body=wrap_whatsapp_message(f"{en}\n{te}"))
            return
        except RuntimeError:
            await send_text_message(
                cfg,
                to_wa_id=wa_from,
                body=wrap_whatsapp_message(
                    "Could not read the prescription (no OCR reader available).\n"
                    "ప్రిస్క్రిప్షన్ చదవలేకపోయాము — రీడర్ అందుబాటులో లేదు."
                ),
            )
            return
        except Exception as exc:  # noqa: BLE001
            logger.exception("whatsapp extract failed")
            await send_text_message(cfg, to_wa_id=wa_from, body=wrap_whatsapp_message(f"Error: {type(exc).__name__}"))
            return
        sess = get_session(wa_from)
        sess.prescription_id = rx_id
        sess.last_summary_te = reply
        await send_text_message(cfg, to_wa_id=wa_from, body=wrap_whatsapp_message(reply))
        return

    text = str(msg.get("text") or "").strip()
    logger.info("whatsapp text from=%s chars=%s", wa_from, len(text))
    sess = get_session(wa_from)
    if sess.prescription_id and text and not is_symptom_triage_intent(text):
        grounded = answer_from_prescription(db, sess.prescription_id, text, catalog)
        await send_text_message(cfg, to_wa_id=wa_from, body=wrap_whatsapp_message(grounded))
        return

    if not text:
        await send_text_message(
            cfg,
            to_wa_id=wa_from,
            body=wrap_whatsapp_message(
                "Describe symptoms in text, or send a prescription photo/PDF.\n"
                "లక్షణాలు టెక్స్ట్‌లో చెప్పండి, లేదా ప్రిస్క్రిప్షన్ పంపండి."
            ),
        )
        return

    lang = detect_reply_lang(text)
    guidance = build_voice_guidance(
        cfg,
        transcript=text,
        patient="self",
        lang="en" if lang == "en" else "te",
        triage_ai=triage_ai,
    )
    te = str(guidance.get("message_te") or "")
    en = str(guidance.get("message_en") or "")
    if lang == "en":
        reply = en or te
    elif lang == "te":
        reply = te or en
    else:
        reply = f"{te}\n\n{en}" if te and en and te != en else (te or en)
    if guidance.get("call_108"):
        reply += "\n\n🚨 Call 108 now | వెంటనే 108 కి కాల్ చేయండి."
    if not sess.prescription_id:
        reply += "\n\n📄 Send a prescription photo/PDF anytime | ప్రిస్క్రిప్షన్ ఫోటో/PDF పంపవచ్చు."
    await send_text_message(cfg, to_wa_id=wa_from, body=wrap_whatsapp_message(reply))