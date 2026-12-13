import json
from pathlib import Path

from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
import pytest

from app.config import Settings
from app.main import create_app
from app.triage_ai.service import TriageAiService
from tests.test_w5_scheduler_and_library import _MultiMedReader, _sample_png

MEDS = [{"name": "Paracetamol", "strength": "650mg", "dose": "1 Tab", "frequency": "1-0-1"}]


class _Provider:
    name = "fake"
    model = "fake"

    def __init__(self, kind: str = "answer", answer: str = "It is commonly used for fever and pain.") -> None:
        self.reply = json.dumps({"kind": kind, "answer": answer})
        self.seen = ""

    def complete(self, system: str, user: str, schema: dict | None) -> str:
        self.seen = user
        return self.reply


def _app(tmp_path: Path, provider: _Provider | None = None, local_only: bool = False):
    cfg = Settings(
        database_url=f"sqlite:///{(tmp_path / 'a.db').as_posix()}",
        image_store_dir=str(tmp_path / "enc"),
        image_encryption_key=Fernet.generate_key().decode("ascii"),
        local_only=local_only,
    )
    return create_app(cfg, {"paddle": _MultiMedReader()}, TriageAiService(provider or _Provider()))


def _extract(client: TestClient, consent: str):
    return client.post(
        "/api/prescriptions/extract",
        files={"files": ("rx.png", _sample_png(), "image/png")},
        data={"consent_store": consent, "reader_mode": "local_only"},
    )


def test_nothing_is_stored_without_consent(tmp_path: Path) -> None:
    with TestClient(_app(tmp_path)) as client:
        res = _extract(client, "false")
        assert res.status_code == 400
        assert res.json()["detail"]["code"] == "consent_required"
        assert client.get("/api/prescriptions").json()["prescriptions"] == []
    assert list((tmp_path / "enc").glob("*.enc")) == []


def test_delete_removes_one_prescription_and_its_photos_only(tmp_path: Path) -> None:
    with TestClient(_app(tmp_path)) as client:
        first, second = (_extract(client, "true").json()["prescription_id"] for _ in range(2))
        assert client.get(f"/api/prescriptions/{first}/pages/0").status_code == 200
        assert client.delete(f"/api/prescriptions/{first}").status_code == 200
        assert client.get(f"/api/prescriptions/{first}").status_code == 404
        assert client.get(f"/api/prescriptions/{first}/pages/0").status_code == 404
        assert client.get(f"/api/prescriptions/{second}/pages/0").status_code == 200
        assert client.delete(f"/api/prescriptions/{first}").status_code == 404
    assert not any(first in p.name for p in (tmp_path / "enc").glob("*.enc"))


def _ask(client: TestClient, consent: bool = True):
    return client.post(
        "/api/prescriptions/ask",
        json={"question": "What is it for?", "lang": "en", "consent_cloud": consent, "medicines": MEDS},
    )


def test_ask_needs_consent_and_respects_local_only(tmp_path: Path) -> None:
    provider = _Provider()
    with TestClient(_app(tmp_path, provider)) as client:
        assert _ask(client, consent=False).status_code == 403
        assert provider.seen == ""
        assert _ask(client).json() == {"kind": "answer", "answer": "It is commonly used for fever and pain."}
    with TestClient(_app(tmp_path, local_only=True)) as client:
        assert _ask(client).status_code == 503


@pytest.mark.parametrize(
    "kind,answer,expected",
    [
        ("emergency", "", "emergency"),
        ("ask_doctor", "ignored", "ask_doctor"),
        ("answer", "Take 1000 mg instead.", "ask_doctor"),  # an amount that is not on the prescription
        ("answer", "You can stop taking it when you feel better.", "ask_doctor"),
        ("answer", "మీరు ఈ మందు మానేయండి.", "ask_doctor"),
        ("answer", "The 650 mg tablet is commonly used for fever.", "answer"),
        ("answer", "", "ask_doctor"),
    ],
)
def test_unsafe_answers_become_ask_your_doctor(tmp_path: Path, kind: str, answer: str, expected: str) -> None:
    with TestClient(_app(tmp_path, _Provider(kind, answer))) as client:
        assert _ask(client).json()["kind"] == expected


def test_a_database_failure_is_explained_not_a_crash(tmp_path: Path, caplog: pytest.LogCaptureFixture) -> None:
    import sqlite3

    from sqlalchemy import event
    from sqlalchemy.orm import Session

    app = _app(tmp_path)
    with TestClient(app) as client:
        rx_id = _extract(client, "true").json()["prescription_id"]

        def fail(*_args: object) -> None:
            from sqlalchemy.exc import OperationalError

            raise OperationalError("UPDATE", {"name": "PRIVATE"}, sqlite3.OperationalError("unable to open database file"))

        event.listen(Session, "before_commit", fail)
        try:
            res = client.delete(f"/api/prescriptions/{rx_id}")
        finally:
            event.remove(Session, "before_commit", fail)
        assert res.status_code == 503
        assert res.json()["detail"]["code"] == "database_unavailable"
        assert "unable to open database file" in caplog.text
        assert "can_create_files=True" in caplog.text and "open_file_limit=" in caplog.text
        assert "PRIVATE" not in caplog.text
        assert client.delete(f"/api/prescriptions/{rx_id}").status_code == 200  # works again afterwards
