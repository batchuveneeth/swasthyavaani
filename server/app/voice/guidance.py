from __future__ import annotations

from app.config import Settings
from app.triage_ai.providers import AiError
from app.triage_ai.service import TriageAiService
from app.voice.triage import voice_triage_from_transcript


def build_voice_guidance(
    cfg: Settings,
    *,
    transcript: str,
    patient: str,
    lang: str,
    triage_ai: TriageAiService | None = None,
) -> dict[str, object]:
    del cfg  # reserved for future provider switches
    rules = voice_triage_from_transcript(transcript, patient)
    tier = str(rules["tier"])
    message_te = str(rules["message_te"])
    message_en = str(rules["message_en"])

    if triage_ai is not None and transcript.strip():
        try:
            pat = patient if patient in ("child", "elderly", "pregnant") else None
            understood = triage_ai.understand(transcript[:600], pat)
            assessment = triage_ai.assess(
                transcript[:600],
                pat,
                understood.get("symptoms", []),
                {},
                rules_tier=tier,
                lang=lang if lang in ("te", "en") else "te",
            )
            tier = assessment.tier
            if assessment.message:
                if lang == "en":
                    message_en = assessment.message
                else:
                    message_te = assessment.message
        except AiError:
            pass

    message = message_en if lang == "en" else message_te
    return {
        **rules,
        "tier": tier,
        "message": message,
        "message_te": message_te,
        "message_en": message_en,
    }