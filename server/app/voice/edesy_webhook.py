from __future__ import annotations

import hmac
import json
import logging
import time
from hashlib import sha256
from typing import Any

logger = logging.getLogger(__name__)

DEFAULT_TOLERANCE_SECONDS = 300


class WebhookSignatureError(Exception):
    pass


def verify_edesy_webhook_signature(
    payload: bytes | str,
    signature_header: str,
    secret: str,
    *,
    tolerance_seconds: int = DEFAULT_TOLERANCE_SECONDS,
) -> None:
    if not secret:
        raise WebhookSignatureError("Webhook secret is not configured")
    if not signature_header:
        raise WebhookSignatureError("Missing X-Webhook-Signature header")

    parts = [p.strip() for p in signature_header.split(",") if p.strip()]
    timestamp: str | None = None
    signature_hex: str | None = None
    for part in parts:
        if part.startswith("t="):
            timestamp = part[2:]
        elif part.startswith("v1="):
            signature_hex = part[3:]

    if not timestamp or not signature_hex:
        raise WebhookSignatureError("Invalid signature header format")

    try:
        ts_int = int(timestamp)
    except ValueError as exc:
        raise WebhookSignatureError("Invalid timestamp in signature header") from exc

    if tolerance_seconds > 0 and abs(int(time.time()) - ts_int) > tolerance_seconds:
        raise WebhookSignatureError("Webhook timestamp outside tolerance window")

    body = payload.decode("utf-8") if isinstance(payload, bytes) else payload
    signed_payload = f"{timestamp}.{body}"
    expected = hmac.new(secret.encode("utf-8"), signed_payload.encode("utf-8"), sha256).hexdigest()
    if not hmac.compare_digest(signature_hex, expected):
        raise WebhookSignatureError("Signature mismatch")


def parse_edesy_webhook_event(payload: bytes) -> dict[str, Any]:
    try:
        data = json.loads(payload.decode("utf-8"))
    except (json.JSONDecodeError, UnicodeDecodeError) as exc:
        raise WebhookSignatureError("Invalid JSON body") from exc
    if not isinstance(data, dict):
        raise WebhookSignatureError("Webhook body must be a JSON object")
    return data


def verify_edesy_webhook_bearer(authorization: str | None, expected: str) -> None:
    if not expected:
        raise WebhookSignatureError("Webhook bearer token is not configured")
    if not authorization:
        raise WebhookSignatureError("Missing Authorization header")
    auth = authorization.strip()
    prefix = "Bearer "
    token = auth[len(prefix) :] if auth.lower().startswith(prefix.lower()) else auth
    if not hmac.compare_digest(token, expected):
        raise WebhookSignatureError("Invalid Authorization header")


def _nested_str(data: dict[str, Any], *keys: str) -> str | None:
    for key in keys:
        val = data.get(key)
        if isinstance(val, str) and val.strip():
            return val.strip()
    analysis = data.get("analysis") if isinstance(data.get("analysis"), dict) else {}
    for key in keys:
        val = analysis.get(key)
        if isinstance(val, str) and val.strip():
            return val.strip()
    return None


def summarize_edesy_event(event: dict[str, Any]) -> dict[str, Any]:
    event_type = event.get("type") or (event.get("data") or {}).get("event_type")
    data = event.get("data") if isinstance(event.get("data"), dict) else {}
    duration = data.get("call_duration") or data.get("duration_seconds") or data.get("duration")
    if duration is not None and not isinstance(duration, int):
        try:
            duration = int(duration)
        except (TypeError, ValueError):
            duration = None
    return {
        "event_id": event.get("id"),
        "type": event_type,
        "agent_id": data.get("agent_id"),
        "conversation_id": data.get("conversation_id") or data.get("call_id"),
        "call_duration": duration,
        "disposition": data.get("disposition") or data.get("outcome"),
        "transcript": _nested_str(data, "transcript", "transcript_text"),
        "summary": _nested_str(data, "summary", "call_summary"),
    }


def patient_from_event(event: dict[str, Any]) -> str:
    """Best-effort caller context for triage (Vani custom fields or analysis blob)."""
    for key in ("patient", "patient_type", "caller_type"):
        raw = event.get(key)
        if isinstance(raw, str) and raw in ("self", "child", "elderly", "pregnant"):
            return raw
    data = event.get("data") if isinstance(event.get("data"), dict) else {}
    for key in ("patient", "patient_type", "caller_type"):
        raw = data.get(key)
        if isinstance(raw, str) and raw in ("self", "child", "elderly", "pregnant"):
            return raw
    analysis = data.get("analysis") if isinstance(data.get("analysis"), dict) else {}
    raw = analysis.get("patient")
    if isinstance(raw, str) and raw in ("self", "child", "elderly", "pregnant"):
        return raw
    return "self"


def event_storage_id(event: dict[str, Any], summary: dict[str, Any]) -> str:
    ext = summary.get("event_id")
    if isinstance(ext, str) and ext:
        return ext[:64]
    conv = summary.get("conversation_id")
    etype = summary.get("type") or "event"
    if isinstance(conv, str) and conv:
        return f"{conv}:{etype}"[:64]
    return f"evt_{abs(hash(json.dumps(event, sort_keys=True)))}"[:64]