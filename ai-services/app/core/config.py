from pydantic_settings import BaseSettings, SettingsConfigDict
from functools import lru_cache


class Settings(BaseSettings):
    """AI Service Configuration Settings"""

    PROJECT_NAME: str = "WebPilot AI - AI Services"
    VERSION: str = "0.1.0"
    ENVIRONMENT: str = "development"
    AI_SERVICE_PORT: int = 8000
    AI_SERVICE_HOST: str = "0.0.0.0"
    BACKEND_API_URL: str = "http://localhost:5000"
    LOG_LEVEL: str = "info"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()

