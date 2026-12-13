"""HTTP endpoints for the triage AI (/api/triage/*). Off when no key is configured; the app then uses its rules."""
from __future__ import annotations

import logging
import time
from collections import defaultdict, deque
from typing import Literal

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field, field_validator

from app.config import Settings
from app.triage_ai.catalogue import SYMPTOM_IDS
from app.triage_ai.providers import AiError, ClaudeProvider, GeminiProvider
from app.triage_ai.service import TriageAiService

log = logging.getLogger("swasthyavaani.triage_ai")

MAX_TRANSCRIPT_CHARS = 600
RATE_LIMIT = 30  # requests per minute per client
Patient = Literal["self", "child", "elderly", "pregnant"]
TierName = Literal["emergency", "urgent", "nonurgent"]


class UnderstandIn(BaseModel):
    transcript: str = Field(min_length=1, max_length=MAX_TRANSCRIPT_CHARS)
    patient: Patient | None = None


class Answers(BaseModel):
    breathing: Literal["yes", "no", "unknown"] | None = None
    chestOrDizzy: Literal["yes", "no", "unknown"] | None = None
    duration: Literal["today", "days2to3", "over3", "unknown"] | None = None
    severity: Literal["mild", "moderate", "severe", "unknown"] | None = None


class AssessIn(BaseModel):
    transcript: str = Field(default="", max_length=MAX_TRANSCRIPT_CHARS)
    patient: Patient | None = None
    symptoms: list[str] = Field(default_factory=list, max_length=len(SYMPTOM_IDS))
    answers: Answers = Field(default_factory=Answers)
    rules_tier: TierName
    lang: Literal["te", "en"] = "te"

    @field_validator("symptoms")
    @classmethod
    def known_symptoms(cls, v: list[str]) -> list[str]:
        if any(s not in SYMPTOM_IDS for s in v):
            raise ValueError("unknown symptom id")
        return v


def service_from_settings(cfg: Settings) -> tuple[TriageAiService | None, str]:
    """Gemini by default (free tier); Claude when chosen. Returns (service, reason-if-off)."""
    choice = cfg.triage_ai_provider.strip().lower()
    if choice == "off":
        return None, "TRIAGE_AI_PROVIDER=off"
    if choice == "claude":
        if not cfg.anthropic_api_key:
            return None, "TRIAGE_AI_PROVIDER=claude but ANTHROPIC_API_KEY is not set"
        try:
            return TriageAiService(ClaudeProvider(cfg.anthropic_api_key, cfg.triage_ai_model)), ""
        except ImportError:
            return None, "the anthropic package is not installed (pip install anthropic)"
    if choice not in ("", "gemini"):
        return None, f"unknown TRIAGE_AI_PROVIDER={choice}"
    if not cfg.gemini_api_key:
        return None, "GEMINI_API_KEY is not set"
    return TriageAiService(GeminiProvider(cfg.gemini_api_key, cfg.triage_ai_model)), ""


def build_triage_router(cfg: Settings, service: TriageAiService | None = None, *, from_settings: bool = True) -> APIRouter:
    reason = ""
    if service is None and from_settings:
        service, reason = service_from_settings(cfg)
    if service:
        log.warning("Triage AI ON: %s (%s)", service.name, service.model)
    else:
        log.warning("Triage AI OFF (%s): the app uses its built-in rules", reason or "disabled")

    router = APIRouter(prefix="/api/triage")
    hits: dict[str, deque[float]] = defaultdict(deque)

    def guard(request: Request) -> TriageAiService:
        if service is None:
            raise HTTPException(status_code=503, detail={"error": "ai_disabled"})
        now = time.monotonic()
        q = hits[request.client.host if request.client else "?"]
        while q and now - q[0] > 60:
            q.popleft()
        if len(q) >= RATE_LIMIT:
            raise HTTPException(status_code=429, detail={"error": "rate_limited"})
        q.append(now)
        return service

    @router.get("/status")
    def status() -> dict:
        return {"enabled": service is not None, "provider": service.name if service else None, "model": service.model if service else None}

    @router.post("/understand")
    def understand(body: UnderstandIn, request: Request) -> dict:
        svc = guard(request)
        try:
            return svc.understand(body.transcript.strip(), body.patient)
        except AiError as exc:
            raise HTTPException(status_code=502, detail={"error": exc.kind}) from exc

    @router.post("/assess")
    def assess(body: AssessIn, request: Request) -> dict:
        svc = guard(request)
        answers = {k: v for k, v in body.answers.model_dump().items() if v}
        try:
            a = svc.assess(body.transcript.strip(), body.patient, body.symptoms, answers, body.rules_tier, body.lang)
        except AiError as exc:
            raise HTTPException(status_code=502, detail={"error": exc.kind}) from exc
        return {"tier": a.tier, "message": a.message}

    return router
