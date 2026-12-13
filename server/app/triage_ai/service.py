"""Triage AI service: validates model output and applies the rules floor."""
from __future__ import annotations

import json
import re
from dataclasses import dataclass
from typing import Any

from app.triage_ai.catalogue import DURATIONS, SEVERITIES, SYMPTOM_IDS, TIERS, more_urgent
from app.triage_ai.guard import check_message
from app.triage_ai.prompts import (
    ASSESS_SCHEMA,
    ASSESS_SYSTEM,
    UNDERSTAND_SCHEMA,
    UNDERSTAND_SYSTEM,
    assess_user_message,
    understand_user_message,
)
from app.triage_ai.providers import AiError, TextProvider


def _parse_json(text: str) -> dict[str, Any]:
    cleaned = text.strip()
    m = re.match(r"^```(?:json)?\s*(.*?)\s*```$", cleaned, re.S | re.I)
    if m:
        cleaned = m.group(1)
    try:
        data = json.loads(cleaned)
    except json.JSONDecodeError as exc:
        raise AiError("invalid_output") from exc
    if not isinstance(data, dict):
        raise AiError("invalid_output")
    return data


@dataclass
class Assessment:
    tier: str
    message: str | None  # None: show the app's fixed text for `tier`
    ai_tier: str


class TriageAiService:
    def __init__(self, provider: TextProvider) -> None:
        self.provider = provider

    @property
    def name(self) -> str:
        return self.provider.name

    @property
    def model(self) -> str:
        return self.provider.model

    def understand(self, transcript: str, patient: str | None) -> dict[str, Any]:
        """Symptom IDs (unknown ones dropped), plus duration/severity when mentioned."""
        data = _parse_json(self.provider.complete(UNDERSTAND_SYSTEM, understand_user_message(transcript, patient), UNDERSTAND_SCHEMA))
        raw = data.get("symptoms")
        if not isinstance(raw, list):
            raise AiError("invalid_output")
        symptoms: list[str] = []
        for s in raw:
            if s in SYMPTOM_IDS and s not in symptoms:
                symptoms.append(s)
        out: dict[str, Any] = {"symptoms": symptoms}
        if data.get("duration") in DURATIONS:
            out["duration"] = data["duration"]
        if data.get("severity") in SEVERITIES:
            out["severity"] = data["severity"]
        return out

    def assess(self, transcript: str, patient: str | None, symptoms: list[str], answers: dict[str, str], rules_tier: str, lang: str) -> Assessment:
        """The AI picks the pathway and writes the guidance; the rules tier is a floor it can never go below."""
        data = _parse_json(
            self.provider.complete(ASSESS_SYSTEM, assess_user_message(transcript, patient, symptoms, answers, lang), ASSESS_SCHEMA)
        )
        ai_tier = data.get("tier")
        if ai_tier not in TIERS:
            raise AiError("invalid_output")
        tier = more_urgent(ai_tier, rules_tier)
        message = data.get("message") if isinstance(data.get("message"), str) else ""
        # A message written for a lower pathway than the floor would under-sell the risk: drop it.
        safe = check_message(message, tier) if tier == ai_tier else None
        return Assessment(tier=tier, message=safe, ai_tier=ai_tier)
