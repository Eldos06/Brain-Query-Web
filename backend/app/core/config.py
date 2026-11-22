"""Runtime configuration, read from environment variables when supplied."""

import os
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[2]
PROJECT_DIR = BACKEND_DIR.parent
DATA_DIR = Path(os.getenv("BRAINQUERY_DATA_DIR", BACKEND_DIR / "data"))


def _default_database_url() -> str:
    """Keep the app runnable locally before PostgreSQL is configured."""
    return f"sqlite:///{(DATA_DIR / 'brainquery.db').resolve().as_posix()}"


DATABASE_URL = os.getenv("DATABASE_URL", _default_database_url())
APP_NAME = "BrainQuery"
API_PREFIX = "/api"
