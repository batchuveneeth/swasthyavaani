from pathlib import Path
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
import numpy as np
from PIL import Image
import io

from app.config import Settings
from app.main import create_app
from app.readers.base import PrescriptionReader
from app.readers.schema import RawMedicineOutput, RawPrescriptionOutput


def _sample_png() -> bytes:
    arr = np.full((240, 320, 3), 240, dtype=np.uint8)
    arr[60:90, 30:280] = 20
    buf = io.BytesIO()
    Image.fromarray(arr, mode="RGB").save(buf, format="PNG")
    return buf.getvalue()


class _MockReader(PrescriptionReader):
    reader_id = "paddle"
    is_cloud = False

    def is_available(self) -> bool:
        return True

    def read(self, pages_png: list[bytes]) -> RawPrescriptionOutput:
        return RawPrescriptionOutput(
            doctor="Dr. K. Ramesh",
            clinic="Sri Sai Clinic",
            date="2026-12-10",
            medicines=[
                RawMedicineOutput(
                    name="Paracetamol",
                    strength="650mg",
                    form="Tab",
                    dose="1 Tab",
                    frequency="1-0-1",
                    food_timing="after_food",
                    duration_days=3,
                    page_index=0,
                    source_line_index=0,
                    bbox=(0.1, 0.25, 0.85, 0.35),
                )
            ],
        )


def test_confirm_prescription_and_decrypted_page_endpoint(tmp_path: Path) -> None:
    db_file = tmp_path / "w3.db"
    settings = Settings(
        database_url=f"sqlite:///{db_file.as_posix()}",
        image_store_dir=str(tmp_path / "enc"),
        image_encryption_key=Fernet.generate_key().decode("ascii"),
        local_only=True,
        server_tts_enabled=False,
    )
    app = create_app(settings, reader_overrides={"paddle": _MockReader()})
    with TestClient(app) as client:
        ext = client.post(
            "/api/prescriptions/extract",
            files={"files": ("rx.png", _sample_png(), "image/png")},
            data={"consent_store": "true", "consent_cloud": "false", "reader_mode": "local_only"},
        )
        assert ext.status_code == 200
        rx = ext.json()
        rx_id = rx["prescription_id"]
        med_id = rx["medicines"][0]["id"]

        # Decrypted page streams PNG with no-store
        page_res = client.get(f"/api/prescriptions/{rx_id}/pages/0")
        assert page_res.status_code == 200
        assert page_res.headers["content-type"] == "image/png"
        assert page_res.headers["cache-control"] == "no-store"

        # Confirm payload rejected if any field stays "flagged"
        bad_confirm = client.post(
            f"/api/prescriptions/{rx_id}/confirm",
            json={
                "doctor": {"value": "Dr. K. Ramesh", "status": "flagged"},
                "clinic": {"value": "Sri Sai Clinic", "status": "confirmed"},
                "date": {"value": "2026-12-10", "status": "confirmed"},
                "patient_name": {"value": None, "status": "confirmed"},
                "patient_age": {"value": None, "status": "confirmed"},
                "diagnosis": {"value": None, "status": "confirmed"},
                "medicines": [],
            },
        )
        assert bad_confirm.status_code == 422

        # Confirm succeeds once all fields are confirmed or marked_unreadable
        ok_confirm = client.post(
            f"/api/prescriptions/{rx_id}/confirm",
            json={
                "doctor": {"value": "Dr. K. Ramesh", "status": "confirmed"},
                "clinic": {"value": "Sri Sai Clinic", "status": "confirmed"},
                "date": {"value": "2026-12-10", "status": "confirmed"},
                "patient_name": {"value": None, "status": "confirmed"},
                "patient_age": {"value": None, "status": "confirmed"},
                "diagnosis": {"value": None, "status": "confirmed"},
                "medicines": [
                    {
                        "id": med_id,
                        "name": {"value": "Paracetamol", "status": "confirmed"},
                        "strength": {"value": "650mg", "status": "confirmed"},
                        "form": {"value": "Tab", "status": "confirmed"},
                        "dose": {"value": "1 Tab", "status": "confirmed"},
                        "frequency": {"value": "1-0-1", "status": "confirmed"},
                        "food_timing": {"value": "after_food", "status": "confirmed"},
                        "duration_days": {"value": 3, "status": "confirmed"},
                        "instructions": {"value": "", "status": "confirmed"},
                    }
                ],
            },
        )
        assert ok_confirm.status_code == 200
        assert ok_confirm.json()["status"] == "active"

        # Optional server TTS is disabled by default
        tts_res = client.post("/api/tts/speak", json={"text": "నమస్కారం", "lang": "te"})
        assert tts_res.status_code == 501


def test_server_tts_enabled_returns_audio_and_rejects_empty(tmp_path: Path, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    import app.tts.engine as tts_engine

    monkeypatch.setattr(tts_engine, "_synth_piper", lambda text, lang_key, tts_dir: (b"RIFF\x00\x00WAVEfake", "audio/wav"))
    tts_engine._cached_synth.cache_clear()

    db_file = tmp_path / "rx_tts.db"
    settings = Settings(
        database_url=f"sqlite:///{db_file.as_posix()}",
        image_store_dir=str(tmp_path / "enc"),
        image_encryption_key=Fernet.generate_key().decode("ascii"),
        local_only=True,
        server_tts_enabled=True,
        primary_reader="paddle",
        secondary_reader="tesseract",
    )
    app = create_app(settings, reader_overrides={"paddle": _MockReader()})
    with TestClient(app) as client:
        health = client.get("/api/health").json()
        assert health["flags"]["server_tts_enabled"] is True

        ok = client.post("/api/tts/speak", json={"text": "నమస్కారం", "lang": "te"})
        assert ok.status_code == 200
        assert ok.headers["content-type"].startswith("audio/wav")
        assert ok.content.startswith(b"RIFF")

        bad = client.post("/api/tts/speak", json={"text": "   ", "lang": "te"})
        assert bad.status_code == 400
