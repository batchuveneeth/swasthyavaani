"""Symptom catalogue shared with the frontend rules (mirror of src/domain/symptoms.ts)."""
from __future__ import annotations

import json
from pathlib import Path
from typing import Literal

_DATA = json.loads((Path(__file__).with_name("symptoms.json")).read_text(encoding="utf-8"))

SYMPTOMS: list[dict] = _DATA["symptoms"]
SYMPTOM_IDS: list[str] = [s["id"] for s in SYMPTOMS]
EMERGENCY_IDS: frozenset[str] = frozenset(s["id"] for s in SYMPTOMS if s["emergency"])
LABEL_EN: dict[str, str] = {s["id"]: s["en"] for s in SYMPTOMS}

Tier = Literal["emergency", "urgent", "nonurgent"]
TIERS: tuple[str, ...] = ("nonurgent", "urgent", "emergency")  # least to most urgent
DURATIONS = ("today", "days2to3", "over3")
SEVERITIES = ("mild", "moderate", "severe")
PATIENTS = ("self", "child", "elderly", "pregnant")


def tier_rank(tier: str) -> int:
    return TIERS.index(tier)


def more_urgent(a: str, b: str) -> str:
    return a if tier_rank(a) >= tier_rank(b) else b
