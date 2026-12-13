from pathlib import Path
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.readers.base import PrescriptionReader, ReaderMalformedError, ReaderUnavailableError
from app.readers.schema import RawPrescriptionOutput


class _AlwaysMalformedReader(PrescriptionReader):
    reader_id = "gemini"
    is_cloud = True

    def is_available(self) -> bool:
        return True

    def read(self, pages_png: list[bytes]) -> RawPrescriptionOutput:
        raise ReaderMalformedError("Invalid JSON from model")


class _DownReader(PrescriptionReader):
    reader_id = "paddle"
    is_cloud = False

    def is_available(self) -> bool:
        return False

    def read(self, pages_png: list[bytes]) -> RawPrescriptionOutput:
        raise ReaderUnavailableError("Offline")


def test_hostile_image_upload_oversized_and_reader_outage_503(tmp_path: Path) -> None:
    settings = Settings(
        database_url=f"sqlite:///{(tmp_path / 'sec.db').as_posix()}",
        image_store_dir=str(tmp_path / "enc"),
        image_encryption_key=Fernet.generate_key().decode("ascii"),
        local_only=False,
        max_upload_mb=1,
    )
    app = create_app(
        settings,
        reader_overrides={"gemini": _AlwaysMalformedReader(), "paddle": _DownReader()},
    )
    dataset_dir = Path(__file__).resolve().parents[1] / "datasets" / "prescriptions"
    hostile_png = (dataset_dir / "rx_22_prompt_injection.png").read_bytes()

    with TestClient(app) as client:
        # Security headers present
        h = client.get("/api/health")
        assert h.headers["x-content-type-options"] == "nosniff"
        assert h.headers["x-frame-options"] == "DENY"

        # Oversized upload rejected cleanly with 400
        big = b"\x89PNG\r\n\x1a\n" + b"0" * (2 * 1024 * 1024)
        over = client.post("/api/prescriptions/preprocess", files={"files": ("big.png", big, "image/png")})
        assert over.status_code == 400
        assert over.json()["detail"]["code"] == "file_too_large"

        # Hostile image + all readers malformed/unavailable -> fails safely with 503 (never guesses)
        outage = client.post(
            "/api/prescriptions/extract",
            files={"files": ("hostile.png", hostile_png, "image/png")},
            data={"consent_store": "true", "consent_cloud": "true", "reader_mode": "auto"},
        )
        assert outage.status_code == 503
        assert outage.json()["detail"]["code"] == "all_readers_unavailable"
