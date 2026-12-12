"""APScheduler background job & VAPID Web Push dispatcher backed by SQLite."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
import json
from typing import Any

from apscheduler.schedulers.background import BackgroundScheduler
from pywebpush import WebPushException, webpush
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from app.config import Settings
from app.db.models import Medicine, PushSubscription, Reminder, UserSettings


def send_web_push_payload(
    sub: PushSubscription,
    payload: dict[str, Any],
    settings: Settings,
) -> bool:
    if not settings.vapid_private_key or not settings.vapid_public_key:
        return False
    try:
        webpush(
            subscription_info={
                "endpoint": sub.endpoint,
                "keys": {"p256dh": sub.p256dh, "auth": sub.auth},
            },
            data=json.dumps(payload),
            vapid_private_key=settings.vapid_private_key,
            vapid_claims={"sub": settings.vapid_subject},
            ttl=300,
        )
        return True
    except WebPushException:
        return False


def dispatch_due_reminders(session_factory: sessionmaker[Session], settings: Settings) -> int:
    """Checks SQLite for due pending/snoozed reminders and sends grouped Web Push notifications."""
    with session_factory() as db:
        settings_row = db.get(UserSettings, 1)
        offset_h = settings_row.demo_clock_offset_hours if settings_row else 0
        now_utc = datetime.now(timezone.utc) + timedelta(hours=offset_h)

        subs = db.scalars(select(PushSubscription)).all()
        reminders = db.scalars(
            select(Reminder).where(Reminder.status.in_(["pending", "snoozed"]))
        ).all()
        meds = {m.id: m for m in db.scalars(select(Medicine)).all()}

        due_groups: dict[str, list[Reminder]] = {}
        for r in reminders:
            sched = r.snoozed_until_utc or r.scheduled_at_utc
            if sched.tzinfo is None:
                sched = sched.replace(tzinfo=timezone.utc)
            if sched <= now_utc:
                due_groups.setdefault(r.group_key, []).append(r)

        sent_groups = 0
        for group_key, group_rows in due_groups.items():
            names = [meds[r.medicine_id].name for r in group_rows if r.medicine_id in meds]
            med_label = ", ".join(names) if names else "Medicine"
            payload = {
                "title": "SwasthyaVaani · స్వాస్థ్యవాణి",
                "body": f"ఇప్పుడు {med_label} వేసుకునే సమయం · Time for {med_label}",
                "groupId": group_key,
                "url": f"/?reminder={group_key}",
            }
            for sub in subs:
                send_web_push_payload(sub, payload, settings)
            for r in group_rows:
                r.status = "notified"
            sent_groups += 1
        if sent_groups > 0:
            db.commit()
        return sent_groups


def start_scheduler(session_factory: sessionmaker[Session], settings: Settings) -> BackgroundScheduler:
    scheduler = BackgroundScheduler(timezone="UTC")
    scheduler.add_job(
        dispatch_due_reminders,
        "interval",
        seconds=30,
        args=[session_factory, settings],
        id="sv_due_reminders",
        replace_existing=True,
    )
    scheduler.start()
    return scheduler
