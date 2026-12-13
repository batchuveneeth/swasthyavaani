"""Keeps the database usable on a laptop, and says why when it is not."""
from __future__ import annotations

import os
import shutil
from pathlib import Path

WANTED_OPEN_FILES = 4096


def raise_open_file_limit() -> None:
    """macOS terminals allow a program only 256 open files; running out makes SQLite fail to save."""
    try:
        import resource

        soft, hard = resource.getrlimit(resource.RLIMIT_NOFILE)
        target = WANTED_OPEN_FILES if hard == resource.RLIM_INFINITY else min(WANTED_OPEN_FILES, hard)
        if soft != resource.RLIM_INFINITY and soft < target:
            resource.setrlimit(resource.RLIMIT_NOFILE, (target, hard))
    except (ImportError, ValueError, OSError):
        pass  # Windows, or not allowed: carry on with the default


def describe_database_problem(database_url: str) -> str:
    """One log line with the usual causes: folder missing or not writable, disk full, too many open files."""
    folder = Path(database_url.removeprefix("sqlite:///")).resolve().parent
    facts = [f"folder={folder}", f"exists={folder.is_dir()}"]
    try:
        probe = folder / f".write_test_{os.getpid()}"
        probe.touch()
        probe.unlink()
        facts.append("can_create_files=True")
    except OSError as exc:
        facts.append(f"can_create_files=False ({exc.strerror})")
    try:
        facts.append(f"disk_free_mb={shutil.disk_usage(folder).free // 1_000_000}")
    except OSError as exc:
        facts.append(f"disk_free=unknown ({exc.strerror})")
    try:
        import resource

        facts.append(f"open_file_limit={resource.getrlimit(resource.RLIMIT_NOFILE)[0]}")
        facts.append(f"open_files={len(os.listdir('/dev/fd'))}")
    except (ImportError, OSError) as exc:
        facts.append(f"open_files=unknown ({exc})")
    return ", ".join(facts)
