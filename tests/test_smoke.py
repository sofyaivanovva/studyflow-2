from pathlib import Path

from fastapi.testclient import TestClient

from backend.database import create_sqlite_engine
from backend.main import create_app


def test_health_returns_ok(tmp_path: Path) -> None:
    engine = create_sqlite_engine(f"sqlite:///{tmp_path / 'studyflow.db'}")

    with TestClient(create_app(engine)) as client:
        response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
