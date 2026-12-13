"""Tests must not depend on (or use the keys in) a developer's own server/.env."""
from app.config import Settings

Settings.model_config["env_file"] = None
