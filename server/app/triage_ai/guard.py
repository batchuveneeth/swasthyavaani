"""Last line of defence for AI-written guidance: anything that reads like a diagnosis, treatment
advice or false reassurance is blocked and the app shows its fixed rules text instead."""
from __future__ import annotations

import re

MAX_MESSAGE_CHARS = 400

_DIAGNOSIS = [
    re.compile(r"\bdiagnos", re.I),
    re.compile(r"\byou (may |might |could |probably |likely )?(have|got|are suffering)\b", re.I),
    re.compile(r"\bsuffering from\b", re.I),
    re.compile(r"\b(looks|sounds|seems) like\b", re.I),
    re.compile(
        r"\b(infection|disease|dengue|malaria|typhoid|covid|pneumonia|tuberculosis|diabetes|cancer|heart attack|migraine|gastritis|asthma)\b",
        re.I,
    ),
    re.compile(r"వ్యాధి|రోగ నిర్ధారణ|ఇన్ఫెక్షన్|డెంగ్యూ|డెంగీ|మలేరియా|టైఫాయిడ్|కోవిడ్|న్యుమోనియా|క్షయ|మధుమేహం|షుగర్ వ్యాధి|క్యాన్సర్|గుండెపోటు|మైగ్రేన్|ఆస్తమా"),
]
_TREATMENT = [
    re.compile(r"\b(paracetamol|ibuprofen|aspirin|antibiotic|tablet|tablets|pill|pills|capsule|syrup|dose|dosage|injection)\b", re.I),
    re.compile(r"\b\d+\s?(mg|ml)\b", re.I),
    re.compile(r"మాత్ర|ట్యాబ్లెట్|టాబ్లెట్|ఇంజెక్షన్|సిరప్|యాంటీబయాటిక్|పారాసిటమాల్|డోస్"),
]
_REASSURANCE = [
    re.compile(r"\bnothing to worry\b", re.I),
    re.compile(r"\bnot (serious|dangerous|a problem|an emergency)\b", re.I),
    re.compile(r"\bno need\b", re.I),
    re.compile(r"\b(don't|do not|doesn't|does not) need (to see|a doctor|medical)", re.I),
    re.compile(r"\bwill (go away|pass|be fine)\b", re.I),
    re.compile(r"భయపడాల్సిన (అవసరం|పని) లేదు|ఏమీ కాదు|ప్రమాదం లేదు|డాక్టర్ అవసరం లేదు|అవసరం లేదు"),
]
_MARKUP = [re.compile(r"https?://", re.I), re.compile(r"www\.", re.I), re.compile(r"<[a-z/][^>]*>", re.I), re.compile(r"\*\*|```|^#+\s", re.M)]


def check_message(raw: str, tier: str) -> str | None:
    """Returns the cleaned message, or None if it must not be shown."""
    text = (raw or "").strip()
    if not text or len(text) > MAX_MESSAGE_CHARS:
        return None
    for group in (_MARKUP, _DIAGNOSIS, _TREATMENT, _REASSURANCE):
        if any(p.search(text) for p in group):
            return None
    if tier == "emergency" and "108" not in text:
        return None  # an emergency reply must tell them to call 108
    return text
