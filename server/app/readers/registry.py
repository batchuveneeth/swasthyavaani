"""Pluggable reader registry with LOCAL_ONLY enforcement and automatic fallback."""
from __future__ import annotations

import time
from app.config import Settings
from app.readers.base import PrescriptionReader, ReaderMalformedError, ReaderResponse, ReaderUnavailableError
from app.readers.r1_gemini import GeminiVisionReader
from app.readers.r2_ollama import OllamaVlmReader
from app.readers.r3_paddle import PaddleOcrReader
from app.readers.r4_tesseract import TesseractReader


def build_readers(settings: Settings, override_mode: str | None = None) -> dict[str, PrescriptionReader]:
    local_only = settings.local_only or (override_mode == "local_only")
    return {
        "gemini": GeminiVisionReader(
            api_key=settings.gemini_api_key,
            model=settings.gemini_model,
            local_only=local_only,
        ),
        "ollama": OllamaVlmReader(
            base_url=settings.ollama_base_url,
            model=settings.ollama_model,
        ),
        "paddle": PaddleOcrReader(),
        "tesseract": TesseractReader(),
    }


def _fallback_order(preferred: str, local_only: bool) -> list[str]:
    base = ["gemini", "ollama", "paddle", "tesseract"]
    if local_only:
        base = ["ollama", "paddle", "tesseract"]
    ordered = [preferred] if preferred in base else []
    for r in base:
        if r not in ordered:
            ordered.append(r)
    return ordered


def run_with_fallback(
    readers: dict[str, PrescriptionReader],
    preferred_id: str,
    pages_png: list[bytes],
    local_only: bool,
    exclude: set[str] | None = None,
    raw_pages_png: list[bytes] | None = None,
) -> tuple[ReaderResponse | None, list[dict[str, object]], bool]:
    """Runs preferred reader and falls back automatically on outage/rate-limit/malformed output."""
    tried_metrics: list[dict[str, object]] = []
    skipped = exclude or set()
    fallback_triggered = False

    for idx, rid in enumerate(_fallback_order(preferred_id, local_only)):
        if rid in skipped:
            continue
        reader = readers.get(rid)
        if reader is None:
            continue
        if idx > 0:
            fallback_triggered = True
        t0 = time.perf_counter()
        try:
            if not reader.is_available():
                raise ReaderUnavailableError(f"{rid} not available")
            # Vision models are better at reading the actual page than an image
            # transformed for OCR. Local OCR engines still benefit from enhancement.
            reader_pages = raw_pages_png if rid == "gemini" and raw_pages_png else pages_png
            out = reader.read(reader_pages)
            ms = int((time.perf_counter() - t0) * 1000)
            tried_metrics.append({"reader_id": rid, "success": True, "latency_ms": ms, "error_code": None})
            return ReaderResponse(reader_id=rid, output=out, latency_ms=ms), tried_metrics, fallback_triggered
        except (ReaderUnavailableError, ReaderMalformedError, ImportError, OSError) as exc:
            ms = int((time.perf_counter() - t0) * 1000)
            tried_metrics.append(
                {"reader_id": rid, "success": False, "latency_ms": ms, "error_code": exc.__class__.__name__}
            )
            continue
    return None, tried_metrics, fallback_triggered
