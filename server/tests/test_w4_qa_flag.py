from pathlib import Path
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


def test_optional_qa_intent_classifier_disabled_by_default(tmp_path: Path) -> None:
    settings = Settings(
        database_url=f"sqlite:///{(tmp_path / 'qa.db').as_posix()}",
        image_store_dir=str(tmp_path / "enc"),
        image_encryption_key=Fernet.generate_key().decode("ascii"),
        local_only=True,
        intent_llm_enabled=False,
    )
    with TestClient(create_app(settings)) as client:
        res = client.post("/api/qa/classify-intent", json={"question": "When to take Paracetamol?"})
        assert res.status_code == 501
