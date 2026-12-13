import hashlib
import hmac
import json
from pathlib import Path
from unittest.mock import AsyncMock, patch

from alembic import command
from alembic.config import Config
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


def _sign_body(body: bytes, secret: str) -> str:
    digest = hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
    return f"sha256={digest}"


def test_whatsapp_webhook_verify_challenge(tmp_path: Path) -> None:
    db_file = tmp_path / "wa.db"
    settings = Settings(
        database_url=f"sqlite:///{db_file.as_posix()}",
        image_store_dir=str(tmp_path / "images"),
        image_encryption_key=Fernet.generate_key().decode("ascii"),
        whatsapp_verify_token="my_verify_123",
    )
    with TestClient(create_app(settings)) as client:
        bad = client.get("/api/webhooks/whatsapp", params={"hub.mode": "subscribe", "hub.verify_token": "wrong"})
        assert bad.status_code == 403
        ok = client.get(
            "/api/webhooks/whatsapp",
            params={
                "hub.mode": "subscribe",
                "hub.verify_token": "my_verify_123",
                "hub.challenge": "999888",
            },
        )
        assert ok.status_code == 200
        assert ok.text == "999888"


def test_whatsapp_inbound_sends_triage_reply(tmp_path: Path) -> None:
    db_file = tmp_path / "wa2.db"
    alembic_cfg = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    alembic_cfg.set_main_option("script_location", str(Path(__file__).resolve().parents[1] / "alembic"))
    alembic_cfg.set_main_option("sqlalchemy.url", f"sqlite:///{db_file.as_posix()}")
    command.upgrade(alembic_cfg, "head")

    settings = Settings(
        database_url=f"sqlite:///{db_file.as_posix()}",
        image_store_dir=str(tmp_path / "images"),
        image_encryption_key=Fernet.generate_key().decode("ascii"),
        whatsapp_access_token="test_token",
        whatsapp_phone_number_id="1496326723566068",
        whatsapp_default_lang="te",
    )
    payload = {
        "object": "whatsapp_business_account",
        "entry": [
            {
                "changes": [
                    {
                        "value": {
                            "messages": [
                                {
                                    "from": "919876543210",
                                    "id": "wamid.test",
                                    "type": "text",
                                    "text": {"body": "naku jwaram rendu rojulu"},
                                }
                            ]
                        }
                    }
                ]
            }
        ],
    }
    body = json.dumps(payload).encode()

    with patch("app.whatsapp.inbound.send_text_message", new_callable=AsyncMock) as send_mock:
        with TestClient(create_app(settings)) as client:
            resp = client.post("/api/webhooks/whatsapp", content=body)
            assert resp.status_code == 200
            assert resp.json()["status"] == "ok"
            send_mock.assert_awaited_once()
            kwargs = send_mock.await_args.kwargs
            assert kwargs["to_wa_id"] == "919876543210"
            assert "jwaram" in kwargs["body"].lower() or "Prototype" in kwargs["body"]