"""Sarvam AI voice (cloud). Any failure raises TtsUnavailableError so the app uses the device's own voice."""

from __future__ import annotations

import base64
import binascii
from functools import lru_cache
import logging

import httpx

from app.tts.engine import TtsUnavailableError

log = logging.getLogger("swasthyavaani")

URL = "https://api.sarvam.ai/text-to-speech"
TIMEOUT_S = 6.0
MODEL = "bulbul:v4-flash"


# In memory only: spoken sentences can hold medicine details, so they are never written to disk.
# Repeated sentences cost no credits.
@lru_cache(maxsize=256)
def synthesize_sarvam(text: str, lang: str, api_key: str, speaker: str) -> bytes:
    body = {
        "text": text,
        "language_code": "te-IN" if lang == "te" else "en-IN",
        "model": MODEL,
        "speaker": speaker,
        "output_audio_codec": "mp3",
        "speech_sample_rate": 24000,
    }
    try:
        res = httpx.post(URL, json=body, headers={"api-subscription-key": api_key}, timeout=TIMEOUT_S)
    except httpx.HTTPError as exc:
        log.warning("Sarvam voice unreachable: %s", type(exc).__name__)
        raise TtsUnavailableError("Sarvam voice unreachable") from exc
    if res.status_code != 200:
        hint = {401: "check SARVAM_API_KEY", 402: "free credits are used up", 403: "check SARVAM_API_KEY", 429: "too many requests"}
        log.warning("Sarvam voice failed: HTTP %s (%s)", res.status_code, hint.get(res.status_code, "see Sarvam docs"))
        raise TtsUnavailableError(f"Sarvam voice failed: HTTP {res.status_code}")
    try:
        audio = base64.b64decode("".join(res.json()["audios"]), validate=True)
    except (KeyError, TypeError, ValueError, binascii.Error) as exc:
        raise TtsUnavailableError("Sarvam returned an unexpected reply") from exc
    if not audio:
        raise TtsUnavailableError("Sarvam returned empty audio")
    return audio
