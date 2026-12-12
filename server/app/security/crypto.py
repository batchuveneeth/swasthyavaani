from pathlib import Path
from cryptography.fernet import Fernet


class EncryptedImageStore:
    """Encrypts and stores prescription images at rest using Fernet (AES-128-CBC + HMAC-SHA256)."""

    def __init__(self, store_dir: Path, key: str = "") -> None:
        self.store_dir = store_dir
        self.store_dir.mkdir(parents=True, exist_ok=True)
        resolved_key = key.strip()
        if not resolved_key:
            key_file = self.store_dir / ".dev_fernet.key"
            if key_file.exists():
                resolved_key = key_file.read_text(encoding="utf-8").strip()
            else:
                resolved_key = Fernet.generate_key().decode("ascii")
                key_file.write_text(resolved_key, encoding="utf-8")
        self._fernet = Fernet(resolved_key.encode("ascii"))

    def encrypt_and_save(self, relative_name: str, data: bytes) -> Path:
        safe_name = Path(relative_name).name
        target = self.store_dir / f"{safe_name}.enc"
        target.write_bytes(self._fernet.encrypt(data))
        return target

    def read_decrypted(self, encrypted_path: Path) -> bytes:
        return self._fernet.decrypt(encrypted_path.read_bytes())

    def wipe_all(self) -> int:
        deleted = 0
        if not self.store_dir.exists():
            return 0
        for item in self.store_dir.iterdir():
            if item.is_file() and item.name.endswith(".enc"):
                item.unlink(missing_ok=True)
                deleted += 1
        return deleted
