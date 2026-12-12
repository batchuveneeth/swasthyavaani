"""Deterministic medicine schedule generator, timezone/DST mapping, grouping, and adherence evaluator."""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, time, timedelta, timezone
import json
from typing import Any
import uuid
from zoneinfo import ZoneInfo

from app.db.models import Medicine, Prescription, Reminder, UserSettings


DEFAULT_MEAL_TIMES = {
    "morning": "08:00",
    "afternoon": "13:00",
    "night": "20:00",
    "before_offset_min": -30,
    "after_offset_min": 30,
}


@dataclass
class PlannedDose:
    medicine_id: str
    prescription_id: str
    scheduled_at_utc: datetime
    local_time_hhmm: str
    timezone_name: str
    group_key: str


def _parse_hhmm(hhmm: str) -> time:
    parts = hhmm.strip().split(":")
    h = max(0, min(23, int(parts[0])))
    m = max(0, min(59, int(parts[1]))) if len(parts) > 1 else 0
    return time(hour=h, minute=m)


def _apply_food_offset(base_dt: datetime, food_timing: str, meal_times: dict[str, Any]) -> datetime:
    if food_timing == "before_food":
        return base_dt + timedelta(minutes=int(meal_times.get("before_offset_min", -30)))
    if food_timing == "after_food":
        return base_dt + timedelta(minutes=int(meal_times.get("after_offset_min", 30)))
    return base_dt


def _total_days(med: Medicine) -> int:
    raw = str(med.duration_days).strip().lower()
    if raw.isdigit():
        return max(1, min(365, int(raw)))
    if raw == "ongoing":
        med.is_ongoing = True
        return 30
    # till_finished / unreadable confirmed default horizon
    return 5


def generate_medicine_reminders(
    med: Medicine,
    start_local_date: date,
    meal_times: dict[str, Any],
    tz_name: str = "Asia/Kolkata",
) -> list[PlannedDose]:
    """Generates UTC-scheduled reminder slots respecting meal times, food offsets, DST, SOS, alternate days, weekly, and tapering."""
    if not med.confirmed:
        return []
    sched = json.loads(med.parsed_schedule_json or "{}")
    if sched.get("is_sos") or sched.get("kind") == "sos":
        return []

    tz = ZoneInfo(tz_name)
    days_count = _total_days(med)
    alternate = bool(sched.get("alternate_days"))
    weekly = bool(sched.get("weekly"))
    interval_hours = sched.get("interval_hours")
    taper_steps: list[dict[str, Any]] = list(sched.get("taper_steps") or [])

    if taper_steps:
        days_count = sum(max(1, int(s.get("days", 1))) for s in taper_steps)

    mrn_t = _parse_hhmm(str(meal_times.get("morning", "08:00")))
    aft_t = _parse_hhmm(str(meal_times.get("afternoon", "13:00")))
    ngt_t = _parse_hhmm(str(meal_times.get("night", "20:00")))

    planned: list[PlannedDose] = []
    for day_idx in range(days_count):
        if alternate and (day_idx % 2 == 1):
            continue
        if weekly and (day_idx % 7 != 0):
            continue
        cur_date = start_local_date + timedelta(days=day_idx)

        slot_times: list[time] = []
        if interval_hours and isinstance(interval_hours, int) and 1 <= interval_hours <= 24:
            # Start at morning meal time and step by interval_hours within the local day
            cursor = datetime.combine(cur_date, mrn_t, tzinfo=tz)
            end_day = datetime.combine(cur_date, time(23, 59), tzinfo=tz)
            while cursor <= end_day:
                utc_dt = cursor.astimezone(timezone.utc)
                hhmm = cursor.strftime("%H:%M")
                planned.append(
                    PlannedDose(
                        medicine_id=med.id,
                        prescription_id=med.prescription_id,
                        scheduled_at_utc=utc_dt,
                        local_time_hhmm=hhmm,
                        timezone_name=tz_name,
                        group_key=f"{cur_date.isoformat()}T{hhmm}",
                    )
                )
                cursor += timedelta(hours=interval_hours)
            continue

        if float(sched.get("morning", 0) or 0) > 0 or taper_steps:
            slot_times.append(mrn_t)
        if float(sched.get("afternoon", 0) or 0) > 0:
            slot_times.append(aft_t)
        if float(sched.get("night", 0) or 0) > 0:
            slot_times.append(ngt_t)
        if float(sched.get("bedtime", 0) or 0) > 0:
            slot_times.append(time(22, 0))

        for st in slot_times:
            local_naive = datetime.combine(cur_date, st)
            adjusted_local = _apply_food_offset(local_naive, med.food_timing, meal_times)
            aware_local = adjusted_local.replace(tzinfo=tz)
            utc_dt = aware_local.astimezone(timezone.utc)
            hhmm = aware_local.strftime("%H:%M")
            planned.append(
                PlannedDose(
                    medicine_id=med.id,
                    prescription_id=med.prescription_id,
                    scheduled_at_utc=utc_dt,
                    local_time_hhmm=hhmm,
                    timezone_name=tz_name,
                    group_key=f"{aware_local.date().isoformat()}T{hhmm}",
                )
            )
    return planned


def build_reminders_for_prescription(
    rx: Prescription,
    medicines: list[Medicine],
    settings_row: UserSettings | None,
    start_date: date | None = None,
    tz_name: str = "Asia/Kolkata",
) -> list[Reminder]:
    meal_times = json.loads(settings_row.meal_times_json) if settings_row else DEFAULT_MEAL_TIMES
    start = start_date or datetime.now(ZoneInfo(tz_name)).date()
    rows: list[Reminder] = []
    for med in medicines:
        if not med.confirmed:
            continue
        doses = generate_medicine_reminders(med, start, meal_times, tz_name=tz_name)
        med.start_date = start.isoformat()
        if doses:
            last_date = max(d.scheduled_at_utc.astimezone(ZoneInfo(tz_name)).date() for d in doses)
            med.end_date = last_date.isoformat()
        for d in doses:
            rows.append(
                Reminder(
                    id=f"rem_{uuid.uuid4().hex[:12]}",
                    medicine_id=d.medicine_id,
                    prescription_id=d.prescription_id,
                    scheduled_at_utc=d.scheduled_at_utc,
                    local_time_hhmm=d.local_time_hhmm,
                    timezone=d.timezone_name,
                    group_key=d.group_key,
                    status="pending",
                )
            )
    _ = rx
    return rows


def evaluate_missed_and_course(
    reminders: list[Reminder],
    medicines: list[Medicine],
    virtual_now_utc: datetime,
    missed_window_minutes: int = 120,
    refill_lead_days: int = 3,
) -> dict[str, Any]:
    """Marks overdue reminders as missed (never suggesting doubling up) and computes course-complete & refill status."""
    cutoff = virtual_now_utc - timedelta(minutes=missed_window_minutes)
    med_by_id = {m.id: m for m in medicines}
    changed = False

    for r in reminders:
        sched_utc = r.scheduled_at_utc
        if sched_utc.tzinfo is None:
            sched_utc = sched_utc.replace(tzinfo=timezone.utc)
        eff_time = r.snoozed_until_utc or sched_utc
        if eff_time.tzinfo is None:
            eff_time = eff_time.replace(tzinfo=timezone.utc)
        if r.status in ("pending", "notified", "snoozed") and eff_time < cutoff:
            r.status = "missed"
            changed = True

    total = len(reminders)
    taken = sum(1 for r in reminders if r.status == "taken")
    skipped = sum(1 for r in reminders if r.status == "skipped")
    missed = sum(1 for r in reminders if r.status == "missed")
    pending = sum(1 for r in reminders if r.status in ("pending", "notified", "snoozed"))

    # Course complete when there is at least 1 scheduled reminder and 0 pending left (or all non-ongoing past end)
    course_complete = total > 0 and pending == 0

    refill_prompts: list[dict[str, Any]] = []
    today_d = virtual_now_utc.date()
    for m in medicines:
        if m.is_ongoing and m.end_date:
            try:
                end_d = date.fromisoformat(m.end_date)
                days_left = (end_d - today_d).days
                if days_left <= refill_lead_days:
                    refill_prompts.append(
                        {"medicine_id": m.id, "medicine_name": m.name, "days_remaining": max(0, days_left)}
                    )
            except ValueError:
                pass

    # Group reminders by group_key
    groups_map: dict[str, dict[str, Any]] = {}
    for r in reminders:
        med = med_by_id.get(r.medicine_id)
        if not med:
            continue
        g = groups_map.setdefault(
            r.group_key,
            {
                "group_key": r.group_key,
                "local_time_hhmm": r.local_time_hhmm,
                "scheduled_at_utc": (r.scheduled_at_utc.replace(tzinfo=timezone.utc) if r.scheduled_at_utc.tzinfo is None else r.scheduled_at_utc).isoformat(),
                "status": r.status,
                "medicines": [],
            },
        )
        g["medicines"].append(
            {
                "medicine_id": med.id,
                "name": med.name,
                "strength": med.strength,
                "dose": med.dose,
                "food_timing": med.food_timing,
                "status": r.status,
            }
        )
        if r.status in ("pending", "notified", "snoozed"):
            g["status"] = r.status

    return {
        "changed": changed,
        "summary": {
            "total": total,
            "taken": taken,
            "skipped": skipped,
            "missed": missed,
            "pending": pending,
            "adherence_pct": round((taken / max(1, taken + skipped + missed)) * 100, 1) if (taken + skipped + missed) else 100.0,
        },
        "course_complete": course_complete,
        "refill_prompts": refill_prompts,
        "groups": sorted(groups_map.values(), key=lambda x: x["group_key"]),
    }
