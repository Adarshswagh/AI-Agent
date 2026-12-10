from pydantic_settings import BaseSettings, SettingsConfigDict
from functools import lru_cache
from typing import Optional


class Settings(BaseSettings):
    """AI Service Configuration Settings"""

    PROJECT_NAME: str = "WebPilot AI - AI Services"
    VERSION: str = "0.1.0"
    ENVIRONMENT: str = "development"
    AI_SERVICE_PORT: int = 8000
    AI_SERVICE_HOST: str = "0.0.0.0"
    BACKEND_API_URL: str = "http://localhost:5000"
    LOG_LEVEL: str = "info"

    # AI Provider Abstraction Settings
    AI_PROVIDER: str = "auto"  # "auto" | "openai" | "ollama" | "deterministic"
    OPENAI_API_KEY: Optional[str] = None
    OPENAI_MODEL: str = "gpt-4o-mini"
    OPENAI_BASE_URL: str = "https://api.openai.com/v1"
    OLLAMA_BASE_URL: str = "http://localhost:11434"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()

