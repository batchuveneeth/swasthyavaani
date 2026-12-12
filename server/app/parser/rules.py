"""Deterministic rule-based parser for prescription medicine lines, frequencies, durations, and food timing."""
from __future__ import annotations

from dataclasses import dataclass, field
import json
from pathlib import Path
import re
from typing import Literal

from rapidfuzz import fuzz, process

FoodTiming = Literal["before_food", "after_food", "with_food", "any", "UNREADABLE"]
MedicineForm = Literal["Tab", "Cap", "Syp", "Inj", "Oint", "Drops", "Inhaler", "Powder", "Other", "UNREADABLE"]

FORM_MAP: dict[str, MedicineForm] = {
    "tab": "Tab",
    "tablet": "Tab",
    "tablets": "Tab",
    "tabs": "Tab",
    "cap": "Cap",
    "caps": "Cap",
    "capsule": "Cap",
    "capsules": "Cap",
    "syp": "Syp",
    "syrup": "Syp",
    "susp": "Syp",
    "suspension": "Syp",
    "sol": "Syp",
    "solution": "Syp",
    "inj": "Inj",
    "injection": "Inj",
    "oint": "Oint",
    "ointment": "Oint",
    "cream": "Oint",
    "gel": "Oint",
    "lotion": "Oint",
    "drop": "Drops",
    "drops": "Drops",
    "eye drops": "Drops",
    "ear drops": "Drops",
    "nasal drops": "Drops",
    "spray": "Drops",
    "inhaler": "Inhaler",
    "rotacap": "Inhaler",
    "respules": "Inhaler",
    "powder": "Powder",
    "sachet": "Powder",
    "granules": "Powder",
}

STRENGTH_RE = re.compile(
    r"\b\d+(?:\.\d+)?\s*(?:mg|ml|mcg|ug|iu|au|gm|g|%)(?:\s*/\s*\d*(?:\.\d+)?\s*(?:ml|mg))?(?:\s*\+\s*\d+(?:\.\d+)?\s*(?:mg|ml|mcg|iu|g))*\b",
    re.IGNORECASE,
)
FORM_RE = re.compile(
    r"\b(tab(?:let)?s?|cap(?:sule)?s?|syp|syrup|susp(?:ension)?|inj(?:ection)?|oint(?:ment)?|cream|gel|lotion|(?:eye|ear|nasal)\s+drops?|drops?|spray|inhaler|rotacap|respules|powder|sachet)\b\.?",
    re.IGNORECASE,
)

# Dotted/dashed dose patterns: 1-0-1, 0-1-0, 1-1-1, 0-0-1, 1/2-0-1/2, ½-0-½, 1-1-1-1
DASH_FREQ_RE = re.compile(
    r"\b((?:1/2|½|¼|1/4|0|\d+(?:\.\d+)?)\s*[-–/]\s*(?:1/2|½|¼|1/4|0|\d+(?:\.\d+)?)\s*[-–/]\s*(?:1/2|½|¼|1/4|0|\d+(?:\.\d+)?)(?:\s*[-–/]\s*(?:1/2|½|¼|1/4|0|\d+(?:\.\d+)?))?)\b"
)
# Wait: avoid matching date like 10-12-2026 by validating each part <= 4
DURATION_DAYS_RE = re.compile(r"\b(?:x|for)?\s*(\d+)\s*(?:days?|d)\b", re.IGNORECASE)
DURATION_SLASH7_RE = re.compile(r"\b(\d+)\s*/\s*7\b")
DURATION_WEEKS_RE = re.compile(r"\b(?:x|for)?\s*(\d+)\s*(?:weeks?|wks?|w)\b", re.IGNORECASE)
DURATION_MONTHS_RE = re.compile(r"\b(?:x|for)?\s*(\d+)\s*(?:months?|mos?|m)\b", re.IGNORECASE)
TAPER_SEGMENT_RE = re.compile(
    r"(\d+(?:\.\d+)?\s*(?:mg|tab|tabs|cap)?)\s*(?:x|for)\s*(\d+)\s*(?:days?|d)\b",
    re.IGNORECASE,
)


@dataclass
class ParsedFrequency:
    kind: Literal["fixed_slots", "interval", "sos", "alternate_days", "weekly", "tapering", "unparsed"]
    morning: float = 0.0
    afternoon: float = 0.0
    night: float = 0.0
    bedtime: float = 0.0
    interval_hours: int | None = None
    times_per_day: float = 0.0
    is_sos: bool = False
    alternate_days: bool = False
    weekly: bool = False
    taper_steps: list[dict[str, object]] = field(default_factory=list)
    normalized_label: str = "UNREADABLE"


def _parse_qty(token: str) -> float:
    t = token.strip()
    if t in {"1/2", "½"}:
        return 0.5
    if t in {"1/4", "¼"}:
        return 0.25
    try:
        return float(t)
    except ValueError:
        return 0.0


def parse_frequency(raw: str) -> ParsedFrequency:
    text = raw.strip()
    if not text or text.upper() == "UNREADABLE":
        return ParsedFrequency(kind="unparsed", normalized_label="UNREADABLE")

    lower = text.lower()

    # 1. Tapering schedules e.g. "40mg x 3d, 20mg x 3d, 10mg x 3d" or "taper"
    taper_matches = TAPER_SEGMENT_RE.findall(text)
    if len(taper_matches) >= 2 or "taper" in lower:
        steps = [{"dose": d.strip(), "days": int(days)} for d, days in taper_matches]
        return ParsedFrequency(
            kind="tapering",
            morning=1.0,
            times_per_day=1.0,
            taper_steps=steps,
            normalized_label="tapering",
        )

    # 2. SOS / PRN
    if re.search(r"\b(sos|prn|as\s*needed|when\s*required|if\s*needed|అవసరమైతే)\b", lower):
        return ParsedFrequency(kind="sos", is_sos=True, times_per_day=0.0, normalized_label="SOS")

    # 3. Alternate days / Weekly
    if re.search(r"\b(alt(?:ernate)?\s*days?|every\s*other\s*day|eod|రోజు\s*విడిచి\s*రోజు)\b", lower):
        return ParsedFrequency(
            kind="alternate_days",
            morning=1.0,
            times_per_day=0.5,
            alternate_days=True,
            normalized_label="alternate_days",
        )
    if re.search(r"\b(weekly|once\s*(?:a|in\s*a)\s*week|every\s*week|వారానికి\s*ఒకసారి)\b", lower):
        return ParsedFrequency(
            kind="weekly",
            morning=1.0,
            times_per_day=1 / 7,
            weekly=True,
            normalized_label="weekly",
        )

    # 4. Dash/slash numeric patterns (1-0-1, 0-1-0, 1-1-1, 0-0-1, 1/2-0-1/2, 1-1-1-1)
    for m in DASH_FREQ_RE.finditer(text):
        parts = [p.strip() for p in re.split(r"[-–/]", m.group(1))]
        # Rejoin split fractions like 1/2
        merged: list[str] = []
        i = 0
        raw_tokens = re.split(r"([-–/])", m.group(1))
        # Simpler: split ONLY on '-' or '–', keeping '1/2' intact!
        dash_parts = [p.strip() for p in re.split(r"[-–]", m.group(1))]
        if len(dash_parts) in (3, 4):
            nums = [_parse_qty(p) for p in dash_parts]
            if all(0.0 <= n <= 4.0 for n in nums) and sum(nums) > 0:
                if len(nums) == 3:
                    mrn, aft, ngt = nums
                    bed = 0.0
                    label = "-".join(dash_parts)
                else:
                    mrn, aft, ngt, bed = nums
                    label = "-".join(dash_parts)
                return ParsedFrequency(
                    kind="fixed_slots",
                    morning=mrn,
                    afternoon=aft,
                    night=ngt,
                    bedtime=bed,
                    times_per_day=sum(1 for n in nums if n > 0),
                    normalized_label=label,
                )
        _ = (parts, merged, i, raw_tokens)

    # 5. Hourly interval Q4H / Q6H / Q8H / Q12H
    qh = re.search(r"\bq(\d{1,2})h\b|every\s*(\d{1,2})\s*hours?", lower)
    if qh:
        hrs = int(qh.group(1) or qh.group(2))
        if 1 <= hrs <= 24:
            tpd = round(24 / hrs, 2)
            mrn = 1.0 if hrs in (4, 6, 8, 12, 24) else 0.0
            aft = 1.0 if hrs in (4, 6, 8) else 0.0
            ngt = 1.0 if hrs in (4, 6, 8, 12) else 0.0
            return ParsedFrequency(
                kind="interval",
                morning=mrn,
                afternoon=aft,
                night=ngt,
                interval_hours=hrs,
                times_per_day=tpd,
                normalized_label=f"Q{hrs}H",
            )

    # 6. Latin abbreviations: OD, BD/BID, TDS/TID, QID, HS/QHS, STAT
    if re.search(r"\b(qid|q\.i\.d|4\s*times\s*(?:a\s*)?day|four\s*times)\b", lower):
        return ParsedFrequency(kind="fixed_slots", morning=1, afternoon=1, night=1, bedtime=1, times_per_day=4, normalized_label="QID")
    if re.search(r"\b(tds|t\.d\.s|tid|t\.i\.d|thrice\s*daily|3\s*times\s*(?:a\s*)?day|three\s*times)\b", lower):
        return ParsedFrequency(kind="fixed_slots", morning=1, afternoon=1, night=1, times_per_day=3, normalized_label="TDS")
    if re.search(r"\b(bd|b\.d|bid|b\.i\.d|twice\s*daily|2\s*times\s*(?:a\s*)?day|two\s*times|morning\s*(?:and|&|-)\s*night)\b", lower):
        return ParsedFrequency(kind="fixed_slots", morning=1, afternoon=0, night=1, times_per_day=2, normalized_label="BD")
    if re.search(r"\b(hs|qhs|bedtime|at\s*night|night\s*only|రాత్రి\s*మాత్రమే)\b", lower):
        return ParsedFrequency(kind="fixed_slots", morning=0, afternoon=0, night=1, bedtime=0, times_per_day=1, normalized_label="HS")
    if re.search(r"\b(od|o\.d|once\s*daily|once\s*a\s*day|daily|every\s*morning|morning\s*only|stat|రోజుకు\s*ఒకసారి)\b", lower):
        return ParsedFrequency(kind="fixed_slots", morning=1, afternoon=0, night=0, times_per_day=1, normalized_label="OD")

    # 7. Explicit slot words ("morning-afternoon-night", "morning and afternoon", etc.)
    has_m = bool(re.search(r"\b(morning|breakfast|ఉదయం)\b", lower))
    has_a = bool(re.search(r"\b(afternoon|lunch|noon|మధ్యాహ్నం)\b", lower))
    has_n = bool(re.search(r"\b(night|evening|dinner|రాత్రి)\b", lower))
    if has_m or has_a or has_n:
        mrn = 1.0 if has_m else 0.0
        aft = 1.0 if has_a else 0.0
        ngt = 1.0 if has_n else 0.0
        return ParsedFrequency(
            kind="fixed_slots",
            morning=mrn,
            afternoon=aft,
            night=ngt,
            times_per_day=mrn + aft + ngt,
            normalized_label=f"{int(mrn)}-{int(aft)}-{int(ngt)}",
        )

    return ParsedFrequency(kind="unparsed", normalized_label="UNREADABLE")


def parse_food_timing(raw: str) -> FoodTiming:
    lower = raw.lower()
    if re.search(r"\b(before\s*(?:food|meal|meals|breakfast)|empty\s*stomach|bf|ac|a\.c)\b|భోజనానికి\s*ముందు|పరగడుపున", lower):
        return "before_food"
    if re.search(r"\b(after\s*(?:food|meal|meals|breakfast|dinner)|af|pc|p\.c)\b|భోజనం\s*తర్వాత|తిన్న\s*తర్వాత", lower):
        return "after_food"
    if re.search(r"\b(with\s*(?:food|meal|meals)|wf)\b|భోజనంతో", lower):
        return "with_food"
    return "any"


def parse_duration(raw: str) -> int | Literal["till_finished", "ongoing", "UNREADABLE"]:
    lower = raw.lower().strip()
    if not lower or lower == "unreadable":
        return "UNREADABLE"
    if re.search(r"\b(till\s*finished|until\s*finished|complete\s*course)\b", lower):
        return "till_finished"
    if re.search(r"\b(ongoing|continue|lifelong|chronic|regularly)\b", lower):
        return "ongoing"

    # Tapering sum e.g. "40mg x 3d, 20mg x 3d"
    taper_matches = TAPER_SEGMENT_RE.findall(raw)
    if len(taper_matches) >= 2:
        return sum(int(d) for _, d in taper_matches)

    m_days = DURATION_DAYS_RE.search(lower)
    if m_days:
        return int(m_days.group(1))
    m_slash = DURATION_SLASH7_RE.search(lower)
    if m_slash:
        return int(m_slash.group(1))
    m_wks = DURATION_WEEKS_RE.search(lower)
    if m_wks:
        return int(m_wks.group(1)) * 7
    m_mos = DURATION_MONTHS_RE.search(lower)
    if m_mos:
        return int(m_mos.group(1)) * 30
    return "UNREADABLE"


def parse_medicine_line(line: str) -> dict[str, object]:
    """Extracts structured medicine fields from a raw OCR/text line using deterministic rules."""
    cleaned = re.sub(r"\s+", " ", line).strip()
    if not cleaned:
        return {
            "name": "UNREADABLE",
            "strength": "UNREADABLE",
            "form": "UNREADABLE",
            "dose": "UNREADABLE",
            "frequency": "UNREADABLE",
            "food_timing": "UNREADABLE",
            "duration_days": "UNREADABLE",
            "instructions": "",
        }

    form: MedicineForm = "UNREADABLE"
    form_match = FORM_RE.search(cleaned)
    if form_match:
        key = re.sub(r"\s+", " ", form_match.group(1).lower())
        form = FORM_MAP.get(key, "Other")

    strength_match = STRENGTH_RE.search(cleaned)
    strength = re.sub(r"\s+", "", strength_match.group(0)) if strength_match else "UNREADABLE"

    freq = parse_frequency(cleaned)
    food = parse_food_timing(cleaned)
    duration = parse_duration(cleaned)

    dose_match = re.search(
        r"\b(\d+(?:/\d+)?|½|half)\s*(?:tab(?:let)?s?|cap(?:sule)?s?|ml|drops?|puffs?)\b",
        cleaned,
        re.IGNORECASE,
    )
    dose = dose_match.group(0) if dose_match else ("1 " + form if form in ("Tab", "Cap") else "UNREADABLE")

    # Derive name: strip leading index, form prefix, strength, frequency, food, duration tokens
    name_candidate = re.sub(r"^\s*\d+[\).:\-]\s*", "", cleaned)
    if form_match:
        name_candidate = name_candidate.replace(form_match.group(0), " ", 1)
    if strength_match:
        idx = name_candidate.find(strength_match.group(0))
        if idx > 0:
            name_candidate = name_candidate[:idx]
    else:
        for splitter in [
            DASH_FREQ_RE,
            DURATION_DAYS_RE,
            DURATION_WEEKS_RE,
            re.compile(r"\b(od|bd|bid|tds|tid|qid|hs|sos|prn|before\s*food|after\s*food)\b", re.IGNORECASE),
        ]:
            sm = splitter.search(name_candidate)
            if sm and sm.start() > 1:
                name_candidate = name_candidate[: sm.start()]
                break
    name = re.sub(r"^[\s\-.,:]+|[\s\-.,:]+$", "", name_candidate) or "UNREADABLE"

    return {
        "name": name,
        "strength": strength,
        "form": form,
        "dose": dose,
        "frequency": freq.normalized_label,
        "parsed_schedule": {
            "kind": freq.kind,
            "morning": freq.morning,
            "afternoon": freq.afternoon,
            "night": freq.night,
            "bedtime": freq.bedtime,
            "interval_hours": freq.interval_hours,
            "times_per_day": freq.times_per_day,
            "is_sos": freq.is_sos,
            "alternate_days": freq.alternate_days,
            "weekly": freq.weekly,
            "taper_steps": freq.taper_steps,
        },
        "food_timing": food,
        "duration_days": duration,
        "instructions": cleaned if freq.is_sos or freq.kind == "tapering" else "",
    }


class MedicineCatalog:
    """Loads /data/common_medicines.json for existence checks, plausibility bounds, and fuzzy suggestions."""

    def __init__(self, json_path: Path | None = None) -> None:
        if json_path is None:
            json_path = Path(__file__).resolve().parents[3] / "data" / "common_medicines.json"
        data = json.loads(json_path.read_text(encoding="utf-8"))
        self.entries: list[dict[str, object]] = data.get("medicines", [])
        self._lookup: dict[str, dict[str, object]] = {}
        self._choices: list[str] = []
        for entry in self.entries:
            cname = str(entry["name"])
            self._lookup[cname.lower()] = entry
            self._choices.append(cname)
            for alias in entry.get("aliases", []):  # type: ignore[union-attr]
                a = str(alias)
                self._lookup.setdefault(a.lower(), entry)
                self._choices.append(a)

    def find_exact(self, name: str) -> dict[str, object] | None:
        return self._lookup.get(name.strip().lower())

    def suggest(self, name: str, limit: int = 3, score_cutoff: int = 70) -> list[str]:
        cleaned = name.strip()
        if not cleaned or cleaned.upper() == "UNREADABLE":
            return []
        matches = process.extract(cleaned, self._choices, scorer=fuzz.WRatio, limit=limit * 2, score_cutoff=score_cutoff)
        seen: list[str] = []
        for candidate, _score, _idx in matches:
            entry = self._lookup.get(candidate.lower())
            canonical = str(entry["name"]) if entry else candidate
            if canonical not in seen:
                seen.append(canonical)
            if len(seen) >= limit:
                break
        return seen
