"""R2: Local open-source VLM reader via Ollama."""
from __future__ import annotations

import base64
import httpx

from app.readers.base import PrescriptionReader, ReaderUnavailableError
from app.readers.r1_gemini import EXTRACTION_PROMPT, validate_untrusted_model_json
from app.readers.schema import RawPrescriptionOutput


class OllamaVlmReader(PrescriptionReader):
    reader_id = "ollama"
    is_cloud = False

    def __init__(self, base_url: str = "http://localhost:11434", model: str = "", timeout_s: float = 60.0) -> None:
        self._base_url = base_url.rstrip("/")
        self._model = model.strip()
        self._timeout_s = timeout_s

    def is_available(self) -> bool:
        if not self._model:
            return False
        try:
            with httpx.Client(timeout=2.0) as client:
                r = client.get(f"{self._base_url}/api/tags")
                return r.status_code == 200
        except httpx.HTTPError:
            return False

    def read(self, pages_png: list[bytes]) -> RawPrescriptionOutput:
        if not self._model:
            raise ReaderUnavailableError("OLLAMA_MODEL is not configured.")
        images = [base64.b64encode(p).decode("ascii") for p in pages_png]
        try:
            with httpx.Client(timeout=self._timeout_s) as client:
                resp = client.post(
                    f"{self._base_url}/api/generate",
                    json={
                        "model": self._model,
                        "prompt": EXTRACTION_PROMPT,
                        "images": images,
                        "stream": False,
                        "format": "json",
                        "options": {"temperature": 0.0},
                    },
                )
        except httpx.HTTPError as exc:
            raise ReaderUnavailableError(f"Ollama unavailable: {exc.__class__.__name__}") from exc

        if resp.status_code >= 400:
            raise ReaderUnavailableError(f"Ollama returned HTTP {resp.status_code}.")
        text = resp.json().get("response", "")
        return validate_untrusted_model_json(text)
