"""Runtime configuration, read from environment variables when supplied."""

import os
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[2]
PROJECT_DIR = BACKEND_DIR.parent


def _load_local_env() -> None:
    """Load simple KEY=value settings from the ignored backend/.env file."""
    env_file = BACKEND_DIR / ".env"
    if not env_file.exists():
        return
    for line in env_file.read_text(encoding="utf-8-sig").splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#") or "=" not in stripped:
            continue
        key, value = stripped.split("=", 1)
        value = value.strip().strip("\"'")
        if key.strip():
            os.environ.setdefault(key.strip(), value)


_load_local_env()
DATA_DIR = Path(os.getenv("BRAINQUERY_DATA_DIR", BACKEND_DIR / "data"))


def _default_database_url() -> str:
    """Keep the app runnable locally before PostgreSQL is configured."""
    return f"sqlite:///{(DATA_DIR / 'brainquery.db').resolve().as_posix()}"


DATABASE_URL = os.getenv("DATABASE_URL", _default_database_url())
APP_NAME = "BrainQuery"
API_PREFIX = "/api"
