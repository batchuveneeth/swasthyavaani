from pathlib import Path
from alembic import command
from alembic.config import Config
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.security.crypto import EncryptedImageStore


def test_alembic_migration_and_health(tmp_path: Path) -> None:
    db_file = tmp_path / "test.db"
    db_url = f"sqlite:///{db_file.as_posix()}"

    alembic_cfg = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    alembic_cfg.set_main_option("script_location", str(Path(__file__).resolve().parents[1] / "alembic"))
    alembic_cfg.set_main_option("sqlalchemy.url", db_url)
    command.upgrade(alembic_cfg, "head")

    settings = Settings(
        database_url=db_url,
        image_store_dir=str(tmp_path / "images"),
        image_encryption_key=Fernet.generate_key().decode("ascii"),
        local_only=True,
    )
    with TestClient(create_app(settings)) as client:
        res = client.get("/api/health")
        assert res.status_code == 200
        body = res.json()
        assert body["status"] == "ok"
        assert body["local_only"] is True
        assert body["readers"]["gemini_configured"] is False


def test_fernet_image_store_roundtrip_and_wipe(tmp_path: Path) -> None:
    store = EncryptedImageStore(tmp_path / "enc", Fernet.generate_key().decode("ascii"))
    raw = b"synthetic-prescription-bytes"
    enc_path = store.encrypt_and_save("rx1_p0", raw)
    assert enc_path.exists()
    assert enc_path.read_bytes() != raw
    assert store.read_decrypted(enc_path) == raw
    assert store.wipe_all() == 1
    assert not enc_path.exists()


def test_settings_and_privacy_delete_all(tmp_path: Path) -> None:
    db_file = tmp_path / "privacy.db"
    settings = Settings(
        database_url=f"sqlite:///{db_file.as_posix()}",
        image_store_dir=str(tmp_path / "images"),
        image_encryption_key=Fernet.generate_key().decode("ascii"),
        local_only=True,
    )
    app = create_app(settings)
    with TestClient(app) as client:
        put_res = client.put(
            "/api/settings",
            json={
                "lang": "en",
                "voice_speed": 1.1,
                "text_size": "large",
                "high_contrast": True,
                "reduced_motion": True,
                "meal_times": {
                    "morning": "07:30",
                    "afternoon": "13:00",
                    "night": "20:30",
                    "before_offset_min": -30,
                    "after_offset_min": 30,
                },
                "reader_mode": "local_only",
                "cloud_consent": True,
                "missed_window_minutes": 90,
                "refill_lead_days": 5,
                "demo_clock_offset_hours": 0,
            },
        )
        assert put_res.status_code == 200
        # LOCAL_ONLY enforces cloud_consent=False
        assert put_res.json()["cloud_consent"] is False
        assert put_res.json()["meal_times"]["morning"] == "07:30"

        app.state.image_store.encrypt_and_save("sample", b"hello")
        del_res = client.delete("/api/privacy/all")
        assert del_res.status_code == 200
        assert del_res.json() == {"deleted": True, "removed_encrypted_images": 1}

        exp = client.get("/api/privacy/export")
        assert exp.status_code == 200
        assert exp.json() == {"prescriptions": [], "medicines": [], "reminders": []}
