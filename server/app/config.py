from functools import lru_cache
from pathlib import Path
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    local_only: bool = True

    database_url: str = "sqlite:///./data/swasthyavaani.db"
    image_store_dir: str = "./data/encrypted_images"
    image_encryption_key: str = ""

    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"

    # Symptom-triage AI (/api/triage/*). Uses GEMINI_API_KEY by default; independent of LOCAL_ONLY,
    # which only governs the prescription readers. "off" disables it; "claude" needs ANTHROPIC_API_KEY.
    triage_ai_provider: str = ""
    triage_ai_model: str = ""
    anthropic_api_key: str = ""

    primary_reader: str = "paddle"
    secondary_reader: str = "tesseract"
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = ""

    server_tts_enabled: bool = False
    # Sarvam AI voice: used for all speech when a key is set and LOCAL_ONLY is false.
    sarvam_api_key: str = ""
    sarvam_speaker_te: str = "kavitha_te_conversation"
    sarvam_speaker_en: str = "simran_en_customer"

    vapid_public_key: str = ""
    vapid_private_key: str = ""
    vapid_subject: str = "mailto:admin@swasthyavaani.local"

    max_upload_mb: int = 15
    max_pages_per_rx: int = 6
    cors_origins: str = "http://localhost:5173,http://localhost:3000"

    # Edesy Vani voice-agent webhook subscriptions (Settings → Webhooks)
    edesy_webhook_secret: str = ""
    edesy_webhook_bearer: str = ""
    edesy_webhook_tolerance_seconds: int = Field(default=300, ge=0, le=3600)
    edesy_webhook_allow_unsigned: bool = False

    # Meta WhatsApp Cloud API (developers.facebook.com → Configuration / API Setup)
    whatsapp_app_id: str = ""
    whatsapp_phone_number_id: str = ""
    whatsapp_access_token: str = ""
    whatsapp_verify_token: str = ""
    whatsapp_app_secret: str = ""
    whatsapp_api_version: str = "v21.0"
    whatsapp_default_lang: str = "te"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def sarvam_active(self) -> bool:
        return bool(self.sarvam_api_key.strip()) and not self.local_only

    @property
    def image_dir_path(self) -> Path:
        return Path(self.image_store_dir)


@lru_cache
def get_settings() -> Settings:
    return Settings()
