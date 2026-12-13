import hmac
import json
import time
from hashlib import sha256
from pathlib import Path

from alembic import command
from alembic.config import Config
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


def _sign(body: str, secret: str, timestamp: int | None = None) -> str:
    ts = timestamp if timestamp is not None else int(time.time())
    signed = f"{ts}.{body}"
    sig = hmac.new(secret.encode(), signed.encode(), sha256).hexdigest()
    return f"t={ts},v1={sig}"


def test_edesy_webhook_accepts_valid_signature(tmp_path: Path) -> None:
    db_file = tmp_path / "webhook.db"
    db_url = f"sqlite:///{db_file.as_posix()}"
    secret = "whsec_test_secret"

    alembic_cfg = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    alembic_cfg.set_main_option("script_location", str(Path(__file__).resolve().parents[1] / "alembic"))
    alembic_cfg.set_main_option("sqlalchemy.url", db_url)
    command.upgrade(alembic_cfg, "head")

    settings = Settings(
        database_url=db_url,
        image_store_dir=str(tmp_path / "images"),
        image_encryption_key=Fernet.generate_key().decode("ascii"),
        edesy_webhook_secret=secret,
    )
    payload = {
        "id": "evt_test",
        "type": "call.ended",
        "data": {"event_type": "call.ended", "agent_id": 76019, "conversation_id": "conv_x", "call_duration": 42},
    }
    body = json.dumps(payload, separators=(",", ":"))

    with TestClient(create_app(settings)) as client:
        bad = client.post("/api/webhooks/edesy", content=body)
        assert bad.status_code == 401

        ok = client.post(
            "/api/webhooks/edesy",
            content=body,
            headers={"X-Webhook-Signature": _sign(body, secret), "Content-Type": "application/json"},
        )
        assert ok.status_code == 200
        out = ok.json()
        assert out["ok"] is True
        assert out["type"] == "call.ended"
        assert out["agent_id"] == 76019


def test_edesy_webhook_rejects_stale_timestamp(tmp_path: Path) -> None:
    db_file = tmp_path / "stale.db"
    db_url = f"sqlite:///{db_file.as_posix()}"
    secret = "whsec_test_secret"
    settings = Settings(
        database_url=db_url,
        image_store_dir=str(tmp_path / "images"),
        image_encryption_key=Fernet.generate_key().decode("ascii"),
        edesy_webhook_secret=secret,
        edesy_webhook_tolerance_seconds=300,
    )
    body = '{"id":"evt_old","type":"call.ended","data":{}}'
    old_ts = int(time.time()) - 400

    with TestClient(create_app(settings)) as client:
        res = client.post(
            "/api/webhooks/edesy",
            content=body,
            headers={"X-Webhook-Signature": _sign(body, secret, timestamp=old_ts)},
        )
        assert res.status_code == 401


def test_edesy_webhook_accepts_bearer_header(tmp_path: Path) -> None:
    db_file = tmp_path / "bearer.db"
    db_url = f"sqlite:///{db_file.as_posix()}"
    bearer = "12345"
    settings = Settings(
        database_url=db_url,
        image_store_dir=str(tmp_path / "images"),
        image_encryption_key=Fernet.generate_key().decode("ascii"),
        edesy_webhook_bearer=bearer,
    )
    body = '{"id":"evt_b","type":"call.extracted","data":{"agent_id":76019}}'

    with TestClient(create_app(settings)) as client:
        res = client.post(
            "/api/webhooks/edesy",
            content=body,
            headers={"Authorization": bearer},
        )
        assert res.status_code == 200
        assert res.json()["type"] == "call.extracted"


def test_edesy_webhook_persists_and_lists_events(tmp_path: Path) -> None:
    db_file = tmp_path / "store.db"
    db_url = f"sqlite:///{db_file.as_posix()}"
    bearer = "store-token"
    settings = Settings(
        database_url=db_url,
        image_store_dir=str(tmp_path / "images"),
        image_encryption_key=Fernet.generate_key().decode("ascii"),
        edesy_webhook_bearer=bearer,
    )
    body = json.dumps(
        {
            "id": "evt_store_1",
            "type": "call.analyzed",
            "data": {
                "agent_id": 76019,
                "conversation_id": "conv_store",
                "call_duration": 115,
                "summary": "Caller reported fever",
                "transcript": "jwaram rendu rojulu",
            },
        }
    )

    with TestClient(create_app(settings)) as client:
        post = client.post(
            "/api/webhooks/edesy",
            content=body,
            headers={"Authorization": bearer},
        )
        assert post.status_code == 200
        assert post.json()["stored_id"] == "evt_store_1"

        listed = client.get("/api/voice/call-events", params={"agent_id": 76019})
        assert listed.status_code == 200
        events = listed.json()["events"]
        assert len(events) == 1
        assert events[0]["summary"] == "Caller reported fever"
        assert events[0]["transcript"] == "jwaram rendu rojulu"