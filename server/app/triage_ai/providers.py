"""Text providers for the triage AI. Each `complete` returns model text or raises AiError (never logs user text)."""
from __future__ import annotations

import logging
from typing import Any, Protocol

import httpx

log = logging.getLogger("swasthyavaani.triage_ai")

DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"  # free tier; Google's recommended Flash-Lite for new projects
DEFAULT_CLAUDE_MODEL = "claude-haiku-5-5"
TIMEOUT_S = 15.0

_BLOCKED_FINISH = {"SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "RECITATION"}


class AiError(Exception):
    def __init__(self, kind: str, status: int | None = None) -> None:
        super().__init__(kind)
        self.kind = kind  # timeout | rate_limited | auth | api_error | refused | invalid_output
        self.status = status


class TextProvider(Protocol):
    name: str
    model: str

    def complete(self, system: str, user: str, schema: dict[str, Any] | None) -> str: ...


def _fail(provider: str, kind: str, status: int | None = None) -> AiError:
    log.warning("%s call failed: %s%s", provider, kind, f" status={status}" if status else "")
    return AiError(kind, status)


class GeminiProvider:
    name = "gemini"

    def __init__(self, api_key: str, model: str = "", http: httpx.Client | None = None) -> None:
        self._key = api_key.strip()
        self.model = model.strip() or DEFAULT_GEMINI_MODEL
        self._http = http or httpx.Client(timeout=TIMEOUT_S)

    def complete(self, system: str, user: str, schema: dict[str, Any] | None) -> str:
        gen: dict[str, Any] = {"maxOutputTokens": 1024, "temperature": 0.2, "thinkingConfig": {"thinkingLevel": "MINIMAL"}}
        if schema:
            gen.update({"responseMimeType": "application/json", "responseJsonSchema": schema})
        body = {
            "systemInstruction": {"parts": [{"text": system}]},
            "contents": [{"role": "user", "parts": [{"text": user}]}],
            "generationConfig": gen,
            # People describe emergencies (self-harm, poisoning, bleeding); default filters could block exactly those.
            "safetySettings": [
                {"category": "HARM_CATEGORY_DANGEROUS_CONTENT", "threshold": "BLOCK_ONLY_HIGH"},
                {"category": "HARM_CATEGORY_HARASSMENT", "threshold": "BLOCK_ONLY_HIGH"},
            ],
        }
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.model}:generateContent"
        try:
            resp = self._http.post(url, headers={"x-goog-api-key": self._key}, json=body)
        except httpx.TimeoutException as exc:
            raise _fail(self.name, "timeout") from exc
        except httpx.HTTPError as exc:
            raise _fail(self.name, "api_error") from exc
        if resp.status_code == 429:
            raise _fail(self.name, "rate_limited", 429)
        # Google answers an invalid key with 400 "API key not valid".
        if resp.status_code in (401, 403) or (resp.status_code == 400 and "api key" in resp.text.lower()):
            raise _fail(self.name, "auth", resp.status_code)
        if resp.status_code >= 400:
            raise _fail(self.name, "api_error", resp.status_code)
        try:
            data = resp.json()
        except ValueError as exc:
            raise _fail(self.name, "invalid_output") from exc
        if (data.get("promptFeedback") or {}).get("blockReason"):
            raise _fail(self.name, "refused")
        cand = (data.get("candidates") or [{}])[0]
        finish = cand.get("finishReason")
        if finish in _BLOCKED_FINISH:
            raise _fail(self.name, "refused")
        if finish == "MAX_TOKENS":
            raise _fail(self.name, "invalid_output")
        text = "".join(p.get("text", "") for p in (cand.get("content") or {}).get("parts", []) if not p.get("thought"))
        if not text.strip():
            raise _fail(self.name, "invalid_output")
        return text


class ClaudeProvider:
    """Optional paid switch (TRIAGE_AI_PROVIDER=claude). Needs the `anthropic` package."""

    name = "claude"

    def __init__(self, api_key: str, model: str = "", client: Any | None = None) -> None:
        self.model = model.strip() or DEFAULT_CLAUDE_MODEL
        if client is None:
            import anthropic  # imported lazily: only needed when Claude is chosen

            client = anthropic.Anthropic(api_key=api_key, timeout=TIMEOUT_S, max_retries=1)
        self._client = client

    def complete(self, system: str, user: str, schema: dict[str, Any] | None) -> str:
        if schema:
            system = f"{system}\n\nReply with only a JSON object matching this JSON schema, no other text:\n{schema}"
        try:
            msg = self._client.messages.create(
                model=self.model,
                max_tokens=1024,
                system=system,
                messages=[{"role": "user", "content": user}],
            )
        except Exception as exc:  # SDK error classes vary by version; classify by name/status
            status = getattr(exc, "status_code", None)
            name = type(exc).__name__
            kind = (
                "timeout" if "Timeout" in name
                else "rate_limited" if status == 429
                else "auth" if status in (401, 403)
                else "api_error"
            )
            raise _fail(self.name, kind, status) from exc
        if getattr(msg, "stop_reason", None) == "refusal":
            raise _fail(self.name, "refused")
        if getattr(msg, "stop_reason", None) == "max_tokens":
            raise _fail(self.name, "invalid_output")
        text = "".join(getattr(b, "text", "") for b in msg.content if getattr(b, "type", "") == "text")
        if not text.strip():
            raise _fail(self.name, "invalid_output")
        return text
