from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_DIR = Path(__file__).resolve().parent


class Settings(BaseSettings):
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 2
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    AI_DIR: Path
    API_PREFIX: str = ""
    COOKIE_SECURE: bool = False

    @field_validator("AI_DIR")
    @classmethod
    def resolve_ai_dir(cls, path: Path) -> Path:
        return (BACKEND_DIR / path).resolve()

    # .env 파일을 읽어오도록 지정
    # extra="ignore" : 모르는 변수는 에러 없이 무시
    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env", env_file_encoding="utf-8", extra="ignore"
    )


settings = Settings()
