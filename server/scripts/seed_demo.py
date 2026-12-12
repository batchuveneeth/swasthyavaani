"""Seed SQLite database with a pre-confirmed demo prescription and scheduled reminders."""
from __future__ import annotations

from datetime import date, datetime, timezone
import json
from pathlib import Path
import sys

SERVER_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SERVER_DIR))

from app.config import get_settings
from app.db.models import Base, Medicine, Prescription, UserSettings
from app.db.session import create_session_factory
from app.scheduler.engine import build_reminders_for_prescription


def seed() -> None:
    cfg = get_settings()
    engine, factory = create_session_factory(cfg.database_url)
    Base.metadata.create_all(bind=engine)
    with factory() as db:
        if db.get(Prescription, "rx_seed_demo") is not None:
            print("Seed prescription already exists.")
            return
        s_row = db.get(UserSettings, 1)
        if s_row is None:
            s_row = UserSettings(id=1)
            db.add(s_row)
            db.commit()

        rx = Prescription(
            id="rx_seed_demo",
            title="Dr. K. Ramesh (Seed Demo)",
            doctor="Dr. K. Ramesh",
            clinic="Sri Sai Clinic",
            prescribed_date=date.today().isoformat(),
            patient_name="Sita Devi",
            patient_age="34 yrs",
            diagnosis=None,
            status="active",
            reader_primary="demo_seed",
            reader_secondary=None,
            consent_cloud=False,
        )
        m1 = Medicine(
            id="med_seed_1",
            prescription_id="rx_seed_demo",
            name="Paracetamol",
            strength="650mg",
            form="Tab",
            dose="1 tablet",
            frequency_raw="1-0-1",
            parsed_schedule_json=json.dumps(
                {"kind": "fixed_slots", "morning": 1, "afternoon": 0, "night": 1, "bedtime": 0, "times_per_day": 2, "is_sos": False, "alternate_days": False, "weekly": False}
            ),
            food_timing="after_food",
            duration_days="3",
            instructions="",
            confirmed=True,
            confirmed_at=datetime.now(timezone.utc),
        )
        m2 = Medicine(
            id="med_seed_2",
            prescription_id="rx_seed_demo",
            name="Pantoprazole",
            strength="40mg",
            form="Tab",
            dose="1 tablet",
            frequency_raw="OD",
            parsed_schedule_json=json.dumps(
                {"kind": "fixed_slots", "morning": 1, "afternoon": 0, "night": 0, "bedtime": 0, "times_per_day": 1, "is_sos": False, "alternate_days": False, "weekly": False}
            ),
            food_timing="before_food",
            duration_days="5",
            instructions="",
            confirmed=True,
            confirmed_at=datetime.now(timezone.utc),
        )
        db.add_all([rx, m1, m2])
        db.flush()
        rems = build_reminders_for_prescription(rx, [m1, m2], s_row, start_date=date.today())
        for r in rems:
            db.add(r)
        db.commit()
        print(f"Seeded rx_seed_demo with {len(rems)} reminders.")


if __name__ == "__main__":
    seed()
