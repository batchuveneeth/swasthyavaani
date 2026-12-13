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
from app.whatsapp.cloud import DISCLAIMER_TE, WhatsAppWebhookError, download_media, send_text_message
from app.whatsapp.extract import extract_prescription_from_bytes
from app.whatsapp.session import answer_from_prescription, get_session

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
            body=DISCLAIMER_TE + "PDF/ఫోటో పొందాము — చదివి వివరిస్తున్నాము… (కొన్ని నిమిషాలు పట్టవచ్చు)",
        )
        try:
            data, mime = await download_media(cfg, media_id)
        except WhatsAppWebhookError as exc:
            await send_text_message(cfg, to_wa_id=wa_from, body=DISCLAIMER_TE + f"ఫైల్ డౌన్‌లోడ్ కాలేదు: {exc}")
            return
        if mtype == "document" and mime not in _PDF_MIMES and not filename.lower().endswith(".pdf"):
            await send_text_message(
                cfg,
                to_wa_id=wa_from,
                body=DISCLAIMER_TE + "దయచేసి PDF ప్రిస్క్రిప్షన్ లేదా ఫోటో (చిత్రం) పంపండి.",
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
            await send_text_message(cfg, to_wa_id=wa_from, body=DISCLAIMER_TE + exc.message_te)
            return
        except RuntimeError:
            await send_text_message(
                cfg,
                to_wa_id=wa_from,
                body=DISCLAIMER_TE + "ప్రిస్క్రిప్షన్ చదవలేకపోయాము — రీడర్ అందుబాటులో లేదు.",
            )
            return
        except Exception as exc:  # noqa: BLE001
            logger.exception("whatsapp extract failed")
            await send_text_message(cfg, to_wa_id=wa_from, body=DISCLAIMER_TE + f"లోపం: {type(exc).__name__}")
            return
        sess = get_session(wa_from)
        sess.prescription_id = rx_id
        await send_text_message(cfg, to_wa_id=wa_from, body=DISCLAIMER_TE + reply)
        return

    text = str(msg.get("text") or "").strip()
    logger.info("whatsapp text from=%s chars=%s", wa_from, len(text))
    sess = get_session(wa_from)
    if sess.prescription_id and text:
        grounded = answer_from_prescription(db, sess.prescription_id, text)
        if grounded:
            await send_text_message(cfg, to_wa_id=wa_from, body=DISCLAIMER_TE + grounded)
            return

    if not text:
        await send_text_message(
            cfg,
            to_wa_id=wa_from,
            body=DISCLAIMER_TE + "లక్షణాలు టెక్స్ట్‌లో చెప్పండి, లేదా ప్రిస్క్రిప్షన్ PDF/ఫోటో పంపండి.",
        )
        return

    guidance = build_voice_guidance(
        cfg,
        transcript=text,
        patient="self",
        lang=cfg.whatsapp_default_lang,
        triage_ai=triage_ai,
    )
    reply = str(guidance.get("message") or guidance.get("message_te") or guidance.get("message_en") or "")
    if guidance.get("call_108"):
        reply += "\n\n🚨 108 కి వెంటనే కాల్ చేయండి."
    reply += "\n\n📄 ప్రిస్క్రిప్షన్ PDF లేదా ఫోటో ఇక్కడకు పంపవచ్చు."
    await send_text_message(cfg, to_wa_id=wa_from, body=DISCLAIMER_TE + reply)