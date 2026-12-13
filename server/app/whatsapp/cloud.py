from __future__ import annotations

import hashlib
import hmac
import logging
from typing import Any

import httpx

from app.config import Settings

logger = logging.getLogger(__name__)

DISCLAIMER_TE = (
    "⚠️ ప్రొటోటైప్ — వైద్య సలహా కాదు. ఇది రోగ నిర్ధారణ కాదు.\n"
    "Prototype — not medical advice.\n\n"
)


class WhatsAppWebhookError(Exception):
    pass


def whatsapp_configured(cfg: Settings) -> bool:
    return bool(cfg.whatsapp_access_token.strip() and cfg.whatsapp_phone_number_id.strip())


def verify_subscription(
    *,
    mode: str | None,
    token: str | None,
    challenge: str | None,
    expected_verify_token: str,
) -> str:
    if mode != "subscribe" or not challenge:
        raise WhatsAppWebhookError("Invalid hub.mode or missing challenge")
    if not expected_verify_token:
        raise WhatsAppWebhookError("WHATSAPP_VERIFY_TOKEN is not configured")
    if token != expected_verify_token:
        raise WhatsAppWebhookError("Verify token mismatch")
    return challenge


def verify_signature(raw_body: bytes, signature_header: str | None, app_secret: str) -> None:
    if not app_secret.strip():
        return
    if not signature_header or not signature_header.startswith("sha256="):
        raise WhatsAppWebhookError("Missing or invalid X-Hub-Signature-256")
    expected = signature_header.removeprefix("sha256=")
    digest = hmac.new(app_secret.encode(), raw_body, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(digest, expected):
        raise WhatsAppWebhookError("Webhook signature mismatch")


def iter_inbound_messages(payload: dict[str, Any]) -> list[dict[str, Any]]:
    """User messages: text, document (PDF), or image."""
    out: list[dict[str, Any]] = []
    for entry in payload.get("entry") or []:
        for change in entry.get("changes") or []:
            value = change.get("value") or {}
            for msg in value.get("messages") or []:
                wa_from = msg.get("from") or ""
                if not wa_from:
                    continue
                mtype = str(msg.get("type") or "")
                base = {"from": str(wa_from), "message_id": str(msg.get("id") or ""), "type": mtype}
                if mtype == "text":
                    text = (msg.get("text") or {}).get("body") or ""
                    out.append({**base, "text": str(text).strip()})
                elif mtype == "document":
                    doc = msg.get("document") or {}
                    out.append(
                        {
                            **base,
                            "media_id": str(doc.get("id") or ""),
                            "mime_type": str(doc.get("mime_type") or "application/pdf"),
                            "filename": str(doc.get("filename") or "prescription.pdf"),
                        }
                    )
                elif mtype == "image":
                    img = msg.get("image") or {}
                    out.append(
                        {
                            **base,
                            "media_id": str(img.get("id") or ""),
                            "mime_type": str(img.get("mime_type") or "image/jpeg"),
                            "filename": "prescription.jpg",
                        }
                    )
    return out


def iter_inbound_text_messages(payload: dict[str, Any]) -> list[dict[str, str]]:
    return [
        {"from": m["from"], "text": m["text"], "message_id": m["message_id"]}
        for m in iter_inbound_messages(payload)
        if m.get("type") == "text"
    ]


async def download_media(cfg: Settings, media_id: str) -> tuple[bytes, str]:
    if not media_id:
        raise WhatsAppWebhookError("Missing media id")
    headers = {"Authorization": f"Bearer {cfg.whatsapp_access_token}"}
    api = f"https://graph.facebook.com/{cfg.whatsapp_api_version}/{media_id}"
    async with httpx.AsyncClient(timeout=60.0) as client:
        meta_resp = await client.get(api, headers=headers)
        if meta_resp.status_code >= 400:
            raise WhatsAppWebhookError(f"Media metadata failed ({meta_resp.status_code})")
        meta = meta_resp.json()
        url = meta.get("url")
        mime = str(meta.get("mime_type") or "application/octet-stream")
        if not url:
            raise WhatsAppWebhookError("Media url missing")
        bin_resp = await client.get(url, headers=headers)
    if bin_resp.status_code >= 400:
        raise WhatsAppWebhookError(f"Media download failed ({bin_resp.status_code})")
    return bin_resp.content, mime


async def send_text_message(cfg: Settings, *, to_wa_id: str, body: str) -> None:
    if not whatsapp_configured(cfg):
        raise WhatsAppWebhookError("WhatsApp API credentials are not configured")
    url = (
        f"https://graph.facebook.com/{cfg.whatsapp_api_version}/"
        f"{cfg.whatsapp_phone_number_id}/messages"
    )
    payload = {
        "messaging_product": "whatsapp",
        "to": to_wa_id,
        "type": "text",
        "text": {"preview_url": False, "body": body[:4096]},
    }
    headers = {"Authorization": f"Bearer {cfg.whatsapp_access_token}"}
    async with httpx.AsyncClient(timeout=30.0) as client:
        resp = await client.post(url, json=payload, headers=headers)
    if resp.status_code >= 400:
        logger.warning("whatsapp send failed status=%s body=%s", resp.status_code, resp.text[:500])
        raise WhatsAppWebhookError(f"WhatsApp send failed ({resp.status_code})")