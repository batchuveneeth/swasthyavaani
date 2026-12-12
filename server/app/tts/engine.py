from __future__ import annotations

import asyncio
from functools import lru_cache
import io
from pathlib import Path
import re
import threading
import wave


class TtsUnavailableError(RuntimeError):
    """Raised when neither neural nor local offline TTS can synthesize the text."""


_PIPER_LOCK = threading.Lock()
_PIPER_CACHE: dict[str, object] = {}


def _norm_lang(lang: str) -> str:
    low = (lang or "te").strip().lower()
    return "en" if low.startswith("en") else "te"


def _load_piper_voice(model_path: Path):
    key = str(model_path.resolve())
    with _PIPER_LOCK:
        cached = _PIPER_CACHE.get(key)
        if cached is not None:
            return cached
        from piper.voice import PiperVoice  # type: ignore[import-not-found]

        voice = PiperVoice.load(str(model_path))
        _PIPER_CACHE[key] = voice
        return voice


def _synth_piper(text: str, lang_key: str, tts_dir: Path) -> tuple[bytes, str]:
    filename = "te_IN-maya-medium.onnx" if lang_key == "te" else "en_US-lessac-medium.onnx"
    model_path = tts_dir / filename
    if not model_path.exists():
        raise TtsUnavailableError(f"Offline Piper model missing: {filename}")
    try:
        voice = _load_piper_voice(model_path)
        buf = io.BytesIO()
        with wave.open(buf, "wb") as wav:
            voice.synthesize_wav(text, wav)
        data = buf.getvalue()
        if not data:
            raise TtsUnavailableError("Piper produced empty audio")
        return data, "audio/wav"
    except TtsUnavailableError:
        raise
    except Exception as exc:  # noqa: BLE001
        raise TtsUnavailableError(f"Offline Piper synthesis failed: {exc}") from exc


async def _edge_stream_bytes(text: str, voice_name: str) -> bytes:
    import edge_tts  # type: ignore[import-not-found]

    comm = edge_tts.Communicate(text, voice_name)
    out = bytearray()
    async for chunk in comm.stream():
        if chunk.get("type") == "audio" and chunk.get("data"):
            out.extend(chunk["data"])
    return bytes(out)


def _synth_edge_tts(text: str, lang_key: str) -> tuple[bytes, str]:
    voice_name = "te-IN-ShrutiNeural" if lang_key == "te" else "en-IN-NeerjaNeural"
    try:
        data = asyncio.run(_edge_stream_bytes(text, voice_name))
    except RuntimeError:
        # Running inside an active event loop (e.g. FastAPI async worker)
        result: list[bytes] = []
        err: list[Exception] = []

        def _runner() -> None:
            try:
                result.append(asyncio.run(_edge_stream_bytes(text, voice_name)))
            except Exception as exc:  # noqa: BLE001
                err.append(exc)

        t = threading.Thread(target=_runner, daemon=True)
        t.start()
        t.join(timeout=12)
        if err:
            raise TtsUnavailableError(f"Edge neural TTS failed: {err[0]}") from err[0]
        data = result[0] if result else b""
    except Exception as exc:  # noqa: BLE001
        raise TtsUnavailableError(f"Edge neural TTS failed: {exc}") from exc

    if not data:
        raise TtsUnavailableError("Edge neural TTS produced empty audio")
    return data, "audio/mpeg"


@lru_cache(maxsize=128)
def _cached_synth(text: str, lang_key: str, local_only: bool, tts_dir_str: str) -> tuple[bytes, str]:
    tts_dir = Path(tts_dir_str)
    errors: list[str] = []
    if not local_only:
        try:
            return _synth_edge_tts(text, lang_key)
        except TtsUnavailableError as exc:
            errors.append(str(exc))

    try:
        return _synth_piper(text, lang_key, tts_dir)
    except TtsUnavailableError as exc:
        errors.append(str(exc))

    raise TtsUnavailableError("; ".join(errors) or "No TTS backend available")


def synthesize_speech(text: str, lang: str, local_only: bool, tts_dir: Path) -> tuple[bytes, str]:
    cleaned = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", " ", text).strip()
    if not cleaned:
        raise ValueError("Empty TTS text")
    if len(cleaned) > 2000:
        cleaned = cleaned[:2000]
    lang_key = _norm_lang(lang)
    return _cached_synth(cleaned, lang_key, local_only, str(tts_dir))
