from typing import Annotated, Literal, Self

from pydantic import AnyHttpUrl, Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError


class Settings(BaseSettings):
    model_config = SettingsConfigDict(hide_input_in_errors=True)

    app_env: Literal["development", "production"] = "development"
    secret_key: SecretStr | None = None
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"] = "INFO"
    database_url: str = "sqlite:///./studyflow.db"
    api_prefix: str = Field(default="/api", pattern=r"^(/[A-Za-z0-9_-]+)+$")
    cors_origins: Annotated[list[AnyHttpUrl], NoDecode] = Field(default_factory=list)

    @field_validator("database_url")
    @classmethod
    def validate_database_url(cls, value: str) -> str:
        try:
            backend = make_url(value).get_backend_name()
        except ArgumentError:
            raise ValueError("DATABASE_URL должен быть корректным URL SQLite.") from None
        if backend != "sqlite":
            raise ValueError("DATABASE_URL должен указывать на SQLite.")
        return value

    @field_validator("cors_origins", mode="before")
    @classmethod
    def split_cors_origins(cls, value: object) -> object:
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value

    @field_validator("cors_origins")
    @classmethod
    def validate_cors_origins(cls, value: list[AnyHttpUrl]) -> list[AnyHttpUrl]:
        for origin in value:
            if origin.path not in (None, "/") or any(
                part is not None
                for part in (origin.username, origin.password, origin.query, origin.fragment)
            ):
                raise ValueError("CORS_ORIGINS принимает только источник без пути и credentials.")
        return value

    @model_validator(mode="after")
    def validate_production(self) -> Self:
        if self.app_env == "production":
            secret = self.secret_key.get_secret_value().strip() if self.secret_key else ""
            if secret in {"", "change-me", "change-me-in-production"}:
                raise ValueError(
                    "В production задайте SECRET_KEY. Значение из .env.example недопустимо."
                )
        return self
