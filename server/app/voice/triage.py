from __future__ import annotations

import re
from typing import Literal

PatientKind = Literal["self", "child", "elderly", "pregnant"]
Tier = Literal["emergency", "urgent", "nonurgent"]

_EMERGENCY_PATTERNS = (
    r"108",
    r"chest\s+pain",
    r"heart\s+attack",
    r"ఛాతీ",
    r"గుండె",
    r"breath",
    r"ఊపిరి",
    r"unconscious",
    r"faint",
    r"స్పృహ",
    r"neck\s+stiff",
    r"రొట్టె",
)

_URGENT_PATTERNS = (
    r"severe",
    r"చాలా",
    r"babu|child|pill",
    r"పిల్ల",
    r"pregnant|garbha|garbhini",
    r"గర్భ",
    r"elderly|grand",
    r"వృద్ధ",
    r"3\s*day|మూడు\s*రోజు|rendu\s*rojulu|రోజుల",
    r"high\s*fever|అధిక\s*జ్వర",
)


def voice_triage_from_transcript(transcript: str, patient: str) -> dict[str, object]:
    text = (transcript or "").strip().lower()
    kind: PatientKind = "self"
    if patient in ("child", "elderly", "pregnant", "self"):
        kind = patient  # type: ignore[assignment]

    tier: Tier = "nonurgent"
    if any(re.search(p, text) for p in _EMERGENCY_PATTERNS):
        tier = "emergency"
    elif kind in ("child", "elderly", "pregnant") or any(re.search(p, text) for p in _URGENT_PATTERNS):
        tier = "urgent"

    call_108 = tier == "emergency"

    messages = {
        "emergency": (
            "ఇది వైద్య నిర్ధారణ కాదు. త్వరగా 108 కి కాల్ చేయండి లేదా సమీప ఆసుపత్రికి వెళ్లండి.",
            "This is not a medical diagnosis. Call 108 now or go to the nearest hospital.",
        ),
        "urgent": (
            "ఇది వైద్య నిర్ధారణ కాదు. వీలైనంత త్వరగా డాక్టర్‌ను చూడండి.",
            "This is not a medical diagnosis. Please see a doctor as soon as you can.",
        ),
        "nonurgent": (
            "ఇది వైద్య నిర్ధారణ కాదు. విశ్రాంతి, ద్రవాలు తీసుకోండి; లక్షణాలు పెరిగితే డాక్టర్‌ను సంప్రదించండి.",
            "This is not a medical diagnosis. Rest and fluids; see a doctor if symptoms worsen.",
        ),
    }
    te, en = messages[tier]
    return {
        "tier": tier,
        "message_te": te,
        "message_en": en,
        "call_108": call_108,
        "patient": kind,
        "disclaimer": "prototype_simulated",
    }