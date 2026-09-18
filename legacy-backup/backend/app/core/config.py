from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file="../.env", extra="ignore")

    app_name: str = "BrainQuery API"
    app_env: str = "development"
    secret_key: str = "change-me"
    database_url: str = "postgresql+asyncpg://brainquery:brainquery@localhost:5432/brainquery"
    redis_url: str = "redis://localhost:6379/0"
    celery_broker_url: str = "redis://localhost:6379/1"
    celery_result_backend: str = "redis://localhost:6379/2"
    storage_endpoint: str = "http://localhost:9000"
    storage_access_key: str = "brainquery"
    storage_secret_key: str = "brainquery-secret"
    storage_bucket: str = "brainquery-private"
    ai_provider: str = "openai"
    ai_api_key: str = ""


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()

