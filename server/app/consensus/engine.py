"""Field-by-field dual-reader consensus, medicine-list validation, plausibility flags, and duplicate detection."""
from __future__ import annotations

import re
from typing import TypeVar
import uuid

from app.parser.rules import MedicineCatalog, parse_duration, parse_frequency
from app.readers.schema import (
    UNREADABLE,
    DuplicateNotice,
    ExtractedMedicine,
    ExtractionHeader,
    FieldValue,
    FlagReason,
    RawMedicineOutput,
    RawPrescriptionOutput,
)

T = TypeVar("T")


def _norm_str(val: object) -> str:
    if val is None:
        return ""
    s = str(val).strip()
    if s.upper() == UNREADABLE:
        return UNREADABLE
    return re.sub(r"\s+", " ", s).lower()


def compare_field(
    primary: T,
    secondary: T | None,
    has_secondary: bool,
    extra_flags: list[FlagReason] | None = None,
    allow_empty_single_reader: bool = False,
) -> FieldValue[T]:
    flags: list[FlagReason] = list(extra_flags or [])
    p_norm = _norm_str(primary)
    s_norm = _norm_str(secondary) if has_secondary else ""

    if p_norm == UNREADABLE or (has_secondary and s_norm == UNREADABLE):
        if "unreadable" not in flags:
            flags.append("unreadable")
    if not has_secondary:
        if not (allow_empty_single_reader and p_norm == ""):
            if "single_reader" not in flags:
                flags.append("single_reader")
    elif p_norm != s_norm:
        if "disagreement" not in flags:
            flags.append("disagreement")

    status = "agreed" if not flags else "flagged"
    return FieldValue(
        value=primary,
        primary_value=primary,
        secondary_value=secondary if has_secondary else None,
        status=status,  # type: ignore[arg-type]
        flag_reasons=flags,
    )


def _match_secondary_medicine(
    prim: RawMedicineOutput,
    sec_list: list[RawMedicineOutput],
    used: set[int],
    idx_hint: int,
) -> RawMedicineOutput | None:
    p_name = _norm_str(prim.name)
    for i, cand in enumerate(sec_list):
        if i in used:
            continue
        if _norm_str(cand.name) == p_name and p_name != UNREADABLE:
            used.add(i)
            return cand
    if idx_hint < len(sec_list) and idx_hint not in used:
        used.add(idx_hint)
        return sec_list[idx_hint]
    return None


def _check_plausibility(
    med: RawMedicineOutput,
    entry: dict[str, object] | None,
) -> list[str]:
    flags: list[str] = []
    # Check extreme numeric strength sanity (e.g. > 5000mg tablet or 0mg)
    sm = re.search(r"(\d+(?:\.\d+)?)\s*(mg|mcg|g|iu)\b", med.strength.lower())
    if sm:
        val = float(sm.group(1))
        unit = sm.group(2)
        if val <= 0:
            flags.append("zero_strength")
        elif unit == "mg" and med.form in ("Tab", "Cap") and val > 2500:
            flags.append("unusual_strength_for_form")

    if entry is not None:
        expected_form = str(entry.get("form", ""))
        if med.form != UNREADABLE and expected_form and med.form != expected_form:
            # Allow Tab/Cap interchange only as a soft flag, others flag clearly
            flags.append("unusual_form_for_medicine")

        typical = [str(s).lower().replace(" ", "") for s in entry.get("typical_strengths", [])]  # type: ignore[union-attr]
        norm_strength = med.strength.lower().replace(" ", "")
        if typical and norm_strength != "unreadable" and not any(t in norm_strength or norm_strength in t for t in typical):
            flags.append("unusual_strength_for_medicine")

        max_days = int(entry.get("max_plausible_days", 365))  # type: ignore[arg-type]
        if isinstance(med.duration_days, int) and med.duration_days > max_days:
            flags.append("unusual_duration_for_medicine")

    if isinstance(med.duration_days, int) and med.duration_days > 365:
        flags.append("duration_over_1_year")
    return flags


def build_consensus(
    primary: RawPrescriptionOutput,
    secondary: RawPrescriptionOutput | None,
    catalog: MedicineCatalog,
    active_med_names: list[tuple[str, str]],  # (prescription_id, medicine_name)
) -> tuple[ExtractionHeader, list[ExtractedMedicine]]:
    has_sec = secondary is not None

    header = ExtractionHeader(
        doctor=compare_field(primary.doctor, secondary.doctor if secondary else None, has_sec),
        clinic=compare_field(primary.clinic, secondary.clinic if secondary else None, has_sec, allow_empty_single_reader=True),
        date=compare_field(primary.date, secondary.date if secondary else None, has_sec, allow_empty_single_reader=True),
        patient_name=compare_field(primary.patient_name, secondary.patient_name if secondary else None, has_sec, allow_empty_single_reader=True),
        patient_age=compare_field(primary.patient_age, secondary.patient_age if secondary else None, has_sec, allow_empty_single_reader=True),
        diagnosis=compare_field(primary.diagnosis, secondary.diagnosis if secondary else None, has_sec, allow_empty_single_reader=True),
    )

    sec_meds = secondary.medicines if secondary else []
    used_sec: set[int] = set()
    extracted: list[ExtractedMedicine] = []

    active_lookup = [(rx_id, mname, _norm_str(mname)) for rx_id, mname in active_med_names]

    # Exact names first, so one missed line does not shift every later medicine onto the wrong partner
    pairs: list[tuple[RawMedicineOutput, RawMedicineOutput | None]] = []
    partners: dict[int, RawMedicineOutput | None] = {}
    for idx, pmed in enumerate(primary.medicines):
        same = next((i for i, c in enumerate(sec_meds) if i not in used_sec and _norm_str(c.name) == _norm_str(pmed.name) != UNREADABLE), None)
        if same is not None:
            used_sec.add(same)
            partners[idx] = sec_meds[same]
    for idx, pmed in enumerate(primary.medicines):
        pairs.append((pmed, partners[idx] if idx in partners else _match_secondary_medicine(pmed, sec_meds, used_sec, idx)))
    # A medicine only the second reader saw is kept (every field flagged), never silently dropped
    pairs.extend((c, None) for i, c in enumerate(sec_meds) if i not in used_sec)

    for pmed, smed in pairs:

        # Normalize frequency & food timing for fairer consensus across "BD" vs "1-0-1"
        p_freq_parsed = parse_frequency(pmed.frequency)
        s_freq_parsed = parse_frequency(smed.frequency) if smed else None

        def _freq_sig(fp):  # type: ignore[no-untyped-def]
            return (
                fp.kind,
                fp.morning,
                fp.afternoon,
                fp.night,
                fp.bedtime,
                fp.interval_hours,
                fp.is_sos,
                fp.alternate_days,
                fp.weekly,
            )

        # Catalog lookup & suggestions
        entry = catalog.find_exact(pmed.name)
        name_extra_flags: list[FlagReason] = []
        suggestions: list[str] = []
        if entry is None:
            name_extra_flags.append("unknown_medicine")
            suggestions = catalog.suggest(pmed.name, limit=3)

        plausibility_flags = _check_plausibility(pmed, entry)
        strength_extra: list[FlagReason] = ["plausibility"] if any("strength" in f for f in plausibility_flags) else []
        form_extra: list[FlagReason] = ["plausibility"] if any("form" in f for f in plausibility_flags) else []
        dur_extra: list[FlagReason] = ["plausibility"] if any("duration" in f for f in plausibility_flags) else []

        # Frequency field comparison uses normalized schedule signature if both parsed cleanly
        freq_field = compare_field(pmed.frequency, smed.frequency if smed else None, has_sec)
        if (
            has_sec
            and s_freq_parsed is not None
            and p_freq_parsed.kind != "unparsed"
            and s_freq_parsed.kind != "unparsed"
            and _freq_sig(p_freq_parsed) == _freq_sig(s_freq_parsed)
        ):
            freq_field.status = "agreed"
            freq_field.flag_reasons = []

        # Food timing normalized
        p_food = pmed.food_timing  # already one of the fixed values
        s_food = smed.food_timing if smed else None

        # Duration normalized
        p_dur = pmed.duration_days
        if isinstance(p_dur, str) and p_dur not in ("till_finished", "ongoing", UNREADABLE):
            p_dur = parse_duration(p_dur)
        s_dur = smed.duration_days if smed else None

        # Duplicate check across active prescriptions
        dup: DuplicateNotice | None = None
        norm_p_name = _norm_str(pmed.name)
        canonical_lower = str(entry["name"]).lower() if entry else norm_p_name
        for rx_id, orig_name, norm_active in active_lookup:
            if norm_p_name != UNREADABLE and (norm_active == norm_p_name or norm_active == canonical_lower):
                dup = DuplicateNotice(prescription_id=rx_id, medicine_name=orig_name)
                break

        extracted.append(
            ExtractedMedicine(
                id=f"med_{uuid.uuid4().hex[:10]}",
                name=compare_field(pmed.name, smed.name if smed else None, has_sec, name_extra_flags),
                strength=compare_field(pmed.strength, smed.strength if smed else None, has_sec, strength_extra),
                form=compare_field(pmed.form, smed.form if smed else None, has_sec, form_extra),
                dose=compare_field(pmed.dose, smed.dose if smed else None, has_sec),
                frequency=freq_field,
                parsed_schedule={
                    "kind": p_freq_parsed.kind,
                    "morning": p_freq_parsed.morning,
                    "afternoon": p_freq_parsed.afternoon,
                    "night": p_freq_parsed.night,
                    "bedtime": p_freq_parsed.bedtime,
                    "interval_hours": p_freq_parsed.interval_hours,
                    "times_per_day": p_freq_parsed.times_per_day,
                    "is_sos": p_freq_parsed.is_sos,
                    "alternate_days": p_freq_parsed.alternate_days,
                    "weekly": p_freq_parsed.weekly,
                    "taper_steps": p_freq_parsed.taper_steps,
                    "normalized_label": p_freq_parsed.normalized_label,
                },
                food_timing=compare_field(p_food, s_food, has_sec),
                duration_days=compare_field(p_dur, s_dur, has_sec, dur_extra),
                instructions=compare_field(pmed.instructions, smed.instructions if smed else None, has_sec, allow_empty_single_reader=True),
                page_index=pmed.page_index,
                source_line_index=pmed.source_line_index,
                bbox=pmed.bbox,
                suggestions=suggestions,
                plausibility_flags=plausibility_flags,
                duplicate_notice=dup,
            )
        )

    return header, extracted
