from datetime import date, datetime, timezone
import io
import json
from pathlib import Path
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
import numpy as np
from PIL import Image

from app.config import Settings
from app.db.models import Medicine
from app.main import create_app
from app.readers.base import PrescriptionReader
from app.readers.schema import RawMedicineOutput, RawPrescriptionOutput
from app.scheduler.engine import generate_medicine_reminders


def _sample_png() -> bytes:
    arr = np.full((200, 300, 3), 240, dtype=np.uint8)
    arr[50:80, 20:260] = 20
    buf = io.BytesIO()
    Image.fromarray(arr, mode="RGB").save(buf, format="PNG")
    return buf.getvalue()


def test_scheduler_edge_cases_dst_sos_alt_weekly_taper() -> None:
    meal_times = {"morning": "08:00", "afternoon": "13:00", "night": "20:00", "before_offset_min": -30, "after_offset_min": 30}

    # SOS -> 0 scheduled alarms
    sos_med = Medicine(
        id="m_sos",
        prescription_id="rx1",
        name="Ondansetron",
        parsed_schedule_json=json.dumps({"kind": "sos", "is_sos": True}),
        food_timing="any",
        duration_days="3",
        confirmed=True,
    )
    assert generate_medicine_reminders(sos_med, date(2026, 3, 7), meal_times) == []

    # Alternate days over 4 days -> day 0, day 2 (2 doses)
    alt_med = Medicine(
        id="m_alt",
        prescription_id="rx1",
        name="Calcium",
        parsed_schedule_json=json.dumps({"kind": "alternate_days", "morning": 1, "alternate_days": True}),
        food_timing="after_food",
        duration_days="4",
        confirmed=True,
    )
    alt_doses = generate_medicine_reminders(alt_med, date(2026, 3, 7), meal_times, tz_name="America/New_York")
    assert len(alt_doses) == 2
    # DST transition in America/New_York on 2026-03-08: 08:30 local shifts from UTC-5 (13:30Z) to UTC-4 (12:30Z)
    assert alt_doses[0].scheduled_at_utc.hour == 13
    assert alt_doses[1].scheduled_at_utc.hour == 12

    # Weekly over 14 days -> 2 doses
    wk_med = Medicine(
        id="m_wk",
        prescription_id="rx1",
        name="Vitamin D3",
        parsed_schedule_json=json.dumps({"kind": "weekly", "morning": 1, "weekly": True}),
        food_timing="after_food",
        duration_days="14",
        confirmed=True,
    )
    assert len(generate_medicine_reminders(wk_med, date(2026, 12, 10), meal_times)) == 2

    # Tapering 3d + 3d -> 6 doses
    tap_med = Medicine(
        id="m_tap",
        prescription_id="rx1",
        name="Prednisolone",
        parsed_schedule_json=json.dumps(
            {"kind": "tapering", "morning": 1, "taper_steps": [{"dose": "40mg", "days": 3}, {"dose": "20mg", "days": 3}]}
        ),
        food_timing="after_food",
        duration_days="6",
        confirmed=True,
    )
    assert len(generate_medicine_reminders(tap_med, date(2026, 12, 10), meal_times)) == 6


class _MultiMedReader(PrescriptionReader):
    reader_id = "paddle"
    is_cloud = False

    def is_available(self) -> bool:
        return True

    def read(self, pages_png: list[bytes]) -> RawPrescriptionOutput:
        return RawPrescriptionOutput(
            doctor="Dr. S. Rao",
            clinic="City Clinic",
            date="2026-12-10",
            medicines=[
                RawMedicineOutput(name="Paracetamol", strength="650mg", form="Tab", dose="1 Tab", frequency="1-0-1", food_timing="after_food", duration_days=2),
                RawMedicineOutput(name="Cetirizine", strength="10mg", form="Tab", dose="1 Tab", frequency="1-0-1", food_timing="after_food", duration_days=2),
                RawMedicineOutput(name="Metformin", strength="500mg", form="Tab", dose="1 Tab", frequency="OD", food_timing="after_food", duration_days="ongoing"),
            ],
        )


def test_grouped_reminders_restart_persistence_timeskip_and_library(tmp_path: Path) -> None:
    db_file = tmp_path / "w5.db"
    db_url = f"sqlite:///{db_file.as_posix()}"
    settings = Settings(
        database_url=db_url,
        image_store_dir=str(tmp_path / "enc"),
        image_encryption_key=Fernet.generate_key().decode("ascii"),
        local_only=True,
    )
    app1 = create_app(settings, reader_overrides={"paddle": _MultiMedReader()})
    with TestClient(app1) as client:
        ext = client.post(
            "/api/prescriptions/extract",
            files={"files": ("rx.png", _sample_png(), "image/png")},
            data={"consent_cloud": "false", "reader_mode": "local_only"},
        ).json()
        rx_id = ext["prescription_id"]
        meds = ext["medicines"]

        conf = client.post(
            f"/api/prescriptions/{rx_id}/confirm",
            json={
                "doctor": {"value": "Dr. S. Rao", "status": "confirmed"},
                "clinic": {"value": "City Clinic", "status": "confirmed"},
                "date": {"value": "2026-12-10", "status": "confirmed"},
                "patient_name": {"value": None, "status": "confirmed"},
                "patient_age": {"value": None, "status": "confirmed"},
                "diagnosis": {"value": None, "status": "confirmed"},
                "start_date": "2026-12-10",
                "timezone": "Asia/Kolkata",
                "medicines": [
                    {
                        "id": m["id"],
                        "name": {"value": m["name"]["value"], "status": "confirmed"},
                        "strength": {"value": m["strength"]["value"], "status": "confirmed"},
                        "form": {"value": m["form"]["value"], "status": "confirmed"},
                        "dose": {"value": m["dose"]["value"], "status": "confirmed"},
                        "frequency": {"value": m["frequency"]["value"], "status": "confirmed"},
                        "food_timing": {"value": m["food_timing"]["value"], "status": "confirmed"},
                        "duration_days": {"value": m["duration_days"]["value"], "status": "confirmed"},
                        "instructions": {"value": "", "status": "confirmed"},
                    }
                    for m in meds
                ],
            },
        )
        assert conf.status_code == 200
        assert conf.json()["scheduled_reminders"] > 0

        # Push subscribe / unsubscribe
        sub = client.post(
            "/api/push/subscribe",
            json={"endpoint": "https://push.example/sub1", "keys": {"p256dh": "k1", "auth": "a1"}},
        )
        assert sub.status_code == 200

        # Library search + overlap check
        lib = client.get("/api/prescriptions?q=Rao")
        assert lib.status_code == 200
        assert len(lib.json()["prescriptions"]) == 1

    # Simulate server restart with a brand new FastAPI app pointing to the same SQLite DB
    app2 = create_app(settings)
    with TestClient(app2) as client2:
        rems = client2.get("/api/reminders")
        assert rems.status_code == 200
        groups = rems.json()["groups"]
        assert len(groups) > 0
        # Grouped same-time reminders: morning group contains all 3 medicines at 08:30
        first_group = groups[0]
        assert len(first_group["medicines"]) == 3

        # Snooze then mark taken
        snz = client2.post(f"/api/reminders/{first_group['group_key']}/respond", json={"action": "snooze", "source": "tap"})
        assert snz.status_code == 200
        tkn = client2.post(f"/api/reminders/{first_group['group_key']}/respond", json={"action": "taken", "source": "voice"})
        assert tkn.status_code == 200

        # Time-skip 720h (30 days) -> remaining pending doses become missed and course_complete becomes True
        skip = client2.post("/api/demo/time-skip", json={"hours": 720})
        assert skip.status_code == 200
        assert skip.json()["course_complete"] is True
        assert len(skip.json()["refill_prompts"]) >= 1

        # Archive & Delete
        arch = client2.patch(f"/api/prescriptions/{rx_id}", json={"status": "archived"})
        assert arch.status_code == 200
        assert arch.json()["status"] == "archived"

        deleted = client2.delete(f"/api/prescriptions/{rx_id}")
        assert deleted.status_code == 200
        assert client2.get("/api/prescriptions").json()["prescriptions"] == []
