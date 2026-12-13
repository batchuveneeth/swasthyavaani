import base64

from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
import httpx
import pytest

from app.config import Settings
from app.main import create_app
from app.tts import sarvam


def _client(tmp_path, **kw) -> TestClient:  # type: ignore[no-untyped-def]
    base = dict(
        _env_file=None,
        database_url=f"sqlite:///{(tmp_path / 'v.db').as_posix()}",
        image_store_dir=str(tmp_path / "enc"),
        image_encryption_key=Fernet.generate_key().decode(),
        local_only=False,
        sarvam_api_key="test-key",
    )
    return TestClient(create_app(Settings(**{**base, **kw})))


@pytest.fixture
def calls(monkeypatch):  # type: ignore[no-untyped-def]
    sarvam.synthesize_sarvam.cache_clear()
    seen: list[dict] = []
    state = {"status": 200}

    def post(url, json, headers, timeout):  # type: ignore[no-untyped-def]
        seen.append({"url": url, "json": json, "headers": headers})
        body = {"request_id": None, "audios": [base64.b64encode(b"ID3audio").decode()]}
        return httpx.Response(state["status"], json=body)

    monkeypatch.setattr(sarvam.httpx, "post", post)
    yield seen, state
    sarvam.synthesize_sarvam.cache_clear()


def test_sarvam_speaks_telugu_and_repeats_are_free(tmp_path, calls) -> None:  # type: ignore[no-untyped-def]
    seen, _ = calls
    with _client(tmp_path) as c:
        assert c.get("/api/health").json()["flags"] == {"server_tts_enabled": True, "server_tts_preferred": True}
        for _ in range(2):
            r = c.post("/api/tts/speak", json={"text": "నమస్కారం", "lang": "te"})
            assert (r.status_code, r.content, r.headers["content-type"]) == (200, b"ID3audio", "audio/mpeg")
    assert len(seen) == 1
    assert seen[0]["json"]["language_code"] == "te-IN"
    assert seen[0]["headers"] == {"api-subscription-key": "test-key"}


@pytest.mark.parametrize("status", [401, 402, 429, 500])
def test_failure_is_reported_so_the_device_voice_takes_over(tmp_path, calls, status) -> None:  # type: ignore[no-untyped-def]
    calls[1]["status"] = status
    with _client(tmp_path) as c:
        r = c.post("/api/tts/speak", json={"text": "నమస్కారం", "lang": "te"})
        assert r.status_code == 503
        assert "test-key" not in r.text


def test_local_only_or_no_key_never_calls_sarvam(tmp_path, calls) -> None:  # type: ignore[no-untyped-def]
    for kw in ({"local_only": True}, {"sarvam_api_key": ""}):
        with _client(tmp_path, **kw) as c:
            assert c.get("/api/health").json()["flags"]["server_tts_preferred"] is False
            assert c.post("/api/tts/speak", json={"text": "నమస్కారం", "lang": "te"}).status_code == 501
    assert calls[0] == []
