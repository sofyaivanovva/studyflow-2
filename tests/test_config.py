from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from backend.config import Settings
from backend.main import create_app


def test_development_settings_defaults(monkeypatch: pytest.MonkeyPatch) -> None:
    for field in Settings.model_fields:
        monkeypatch.delenv(field.upper(), raising=False)
    settings = Settings()
    assert settings.app_env == "development"
    assert settings.database_url == "sqlite:///./studyflow.db"
    assert settings.api_prefix == "/api"
    assert settings.cors_origins == []


@pytest.mark.parametrize("secret", [None, " ", "change-me", "change-me-in-production"])
def test_production_settings_reject_placeholder(
    monkeypatch: pytest.MonkeyPatch, secret: str | None
) -> None:
    monkeypatch.setenv("APP_ENV", "production")
    if secret is None:
        monkeypatch.delenv("SECRET_KEY", raising=False)
    else:
        monkeypatch.setenv("SECRET_KEY", secret)

    with pytest.raises(ValidationError, match="задайте SECRET_KEY") as error:
        create_app()
    assert "input_value" not in str(error.value)
    assert "change-me" not in str(error.value)


def test_configured_prefix_and_cors(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("SECRET_KEY", "configured-test-secret")
    monkeypatch.setenv("API_PREFIX", "/study/api")
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'settings.db'}")
    monkeypatch.setenv("CORS_ORIGINS", "http://localhost:5173, https://studyflow.example")

    with TestClient(create_app()) as client:
        assert client.get("/api/health").status_code == 404
        assert client.get("/study/api/health").json()["status"] == "ok"
        result = client.get("/study/api/tasks", headers={"Origin": "http://localhost:5173"})
        assert result.status_code == 200
        assert result.headers["access-control-allow-origin"] == "http://localhost:5173"
        assert result.headers["access-control-expose-headers"] == "X-Total-Count, X-Request-ID"
        assert result.headers["X-Total-Count"] == "0"
        denied = client.get("/study/api/tasks", headers={"Origin": "https://unknown.example"})
        assert "access-control-allow-origin" not in denied.headers
