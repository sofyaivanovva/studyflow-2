import asyncio
import json
import tomllib
from collections.abc import Iterator
from datetime import UTC, datetime
from pathlib import Path
from uuid import UUID

import httpx
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Engine, insert

from backend.database import create_sqlite_engine
from backend.main import create_app
from backend.models import Base, Course, Task

ROOT = Path(__file__).resolve().parents[2]
SPEC = json.loads((ROOT / "docs" / "openapi.json").read_text())
HEALTH = SPEC["paths"]["/api/health"]["get"]
READINESS = SPEC["paths"]["/api/health/ready"]["get"]
TASKS = SPEC["paths"]["/api/tasks"]["get"]


@pytest.fixture
def test_engine(tmp_path: Path) -> Iterator[Engine]:
    engine = create_sqlite_engine(f"sqlite:///{tmp_path / 'contract.sqlite3'}")
    Base.metadata.create_all(engine)
    try:
        with engine.begin() as connection:
            connection.execute(insert(Course), [{"id": value} for value in (3, 4, 5)])
            deadlines = {
                2: datetime(2027, 1, 10, 12, tzinfo=UTC),
                8: datetime(2027, 1, 10, 12, tzinfo=UTC),
                7: datetime(2027, 1, 15, 12, tzinfo=UTC),
            }
            connection.execute(
                insert(Task),
                [
                    {"id": value, "course_id": 3, "due_at": deadlines.get(value)}
                    for value in (4, 8, 7, 1, 2, 11, 12)
                ]
                + [{"id": value, "course_id": 5, "due_at": None} for value in (3, 5, 6, 9, 10)],
            )
        yield engine
    finally:
        engine.dispose()


def get(api: FastAPI, path: str) -> httpx.Response:
    async def request() -> httpx.Response:
        transport = httpx.ASGITransport(app=api, raise_app_exceptions=False)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
            return await client.get(path)

    return asyncio.run(request())


def assert_task_page(response: httpx.Response, total: int) -> list[dict]:
    assert response.status_code == 200
    assert response.headers["X-Total-Count"] == str(total)
    tasks = response.json()
    assert isinstance(tasks, list)
    for task in tasks:
        assert set(task) == set(SPEC["components"]["schemas"]["Task"]["required"])
        assert type(task["id"]) is int and task["id"] > 0
        assert type(task["course_id"]) is int and task["course_id"] > 0
        deadline = task["due_at"]
        if deadline is not None:
            assert isinstance(deadline, str) and deadline.endswith("Z")
            assert datetime.fromisoformat(deadline).tzinfo is UTC
    return tasks


def assert_error(response: httpx.Response, status: int) -> dict[str, str]:
    assert response.status_code == status
    body = response.json()
    assert set(body) == set(SPEC["components"]["schemas"]["Error"]["required"])
    assert all(isinstance(value, str) for value in body.values())
    return body


def test_openapi_contract_health(test_engine: Engine) -> None:
    response = get(create_app(test_engine), "/api/health")
    assert response.status_code == 200
    body = response.json()
    assert set(body) == set(SPEC["components"]["schemas"]["HealthResponse"]["required"])
    example = HEALTH["responses"]["200"]["content"]["application/json"]["example"]
    assert body["status"] == example["status"]
    project = tomllib.loads((ROOT / "pyproject.toml").read_text())
    assert body["version"] == SPEC["info"]["version"] == project["project"]["version"]
    assert type(body["uptime_seconds"]) is int and body["uptime_seconds"] >= 0
    assert body["timestamp"].endswith("Z")
    assert datetime.fromisoformat(body["timestamp"]).tzinfo is UTC
    assert UUID(response.headers["X-Request-ID"]).version == 4


def test_openapi_contract_readiness(test_engine: Engine) -> None:
    app = create_app(test_engine)
    response = get(app, "/api/health/ready")
    assert response.status_code == 200
    assert (
        response.json() == READINESS["responses"]["200"]["content"]["application/json"]["example"]
    )
    generated = app.openapi()
    for path in ("/api/health", "/api/health/ready"):
        for status, response_spec in SPEC["paths"][path]["get"]["responses"].items():
            expected = response_spec["headers"]["X-Request-ID"]
            actual = generated["paths"][path]["get"]["responses"][status]["headers"]["X-Request-ID"]
            assert actual["schema"] == expected["schema"]
            assert actual["required"] == expected["required"]


def test_liveness_stays_up_during_database_failure_and_readiness_recovers(tmp_path: Path) -> None:
    directory = tmp_path / "missing"
    engine = create_sqlite_engine(f"sqlite:///{directory / 'contract.sqlite3'}")
    requested_id = "d72cd942-e22b-40ae-9b26-e7561709c7f7"
    with TestClient(create_app(engine)) as client:
        live = client.get("/api/health", headers={"X-Request-ID": requested_id})
        assert live.status_code == 200
        assert live.headers["X-Request-ID"] == requested_id

        ready = client.get("/api/health/ready", headers={"X-Request-ID": "invalid"})
        expected = READINESS["responses"]["503"]["content"]["application/json"]["example"]
        assert assert_error(ready, 503) == expected
        assert UUID(ready.headers["X-Request-ID"]).version == 4

        directory.mkdir()
        assert client.get("/api/health/ready").json() == {"status": "ready"}
        assert client.get("/api/tasks").json() == []


def test_fr005_generated_openapi_matches_query_type_and_error_codes(test_engine: Engine) -> None:
    generated = create_app(test_engine).openapi()
    operation = generated["paths"]["/api/tasks"]["get"]
    course = next(param for param in operation["parameters"] if param["name"] == "course_id")
    expected_course = next(param for param in TASKS["parameters"] if param["name"] == "course_id")
    assert course["required"] is expected_course["required"]
    for key, value in expected_course["schema"].items():
        assert course["schema"][key] == value

    for status in ("404", "422", "500"):
        response_schema = operation["responses"][status]["content"]["application/json"]["schema"]
        schema_name = response_schema["$ref"].rsplit("/", 1)[1]
        code = generated["components"]["schemas"][schema_name]["properties"]["code"]
        expected_code = TASKS["responses"][status]["content"]["application/json"]["example"]["code"]
        assert code["const"] == expected_code


def test_openapi_example_of_filtered_page(test_engine: Engine) -> None:
    response = get(create_app(test_engine), "/api/tasks?course_id=3&limit=2")
    contract = TASKS["responses"]["200"]
    total = contract["headers"]["X-Total-Count"]["examples"]["filtered"]["value"]
    example = contract["content"]["application/json"]["examples"]["filtered"]["value"]
    assert assert_task_page(response, total) == example


@pytest.mark.parametrize(
    ("query", "expected_ids", "total"),
    [
        ("course_id=3", [2, 8, 7, 1, 4, 11, 12], 7),
        ("course_id=3&limit=2&offset=1", [8, 7], 7),
        ("course_id=3&offset=7", [], 7),
        ("course_id=3&offset=9223372036854775808", [], 7),
        ("", [2, 8, 7, 1, 3, 4, 5, 6, 9, 10, 11, 12], 12),
        ("course_id=4", [], 0),
    ],
)
def test_task_page_order_and_total(
    test_engine: Engine, query: str, expected_ids: list[int], total: int
) -> None:
    response = get(create_app(test_engine), f"/api/tasks?{query}")
    tasks = assert_task_page(response, total)
    assert [task["id"] for task in tasks] == expected_ids
    if query == "course_id=4":
        assert (
            tasks
            == TASKS["responses"]["200"]["content"]["application/json"]["examples"]["empty"][
                "value"
            ]
        )


def test_default_limit_is_twenty(test_engine: Engine) -> None:
    with test_engine.begin() as connection:
        connection.execute(insert(Task), [{"course_id": 5} for _ in range(25)])

    response = get(create_app(test_engine), "/api/tasks?course_id=5")
    assert len(assert_task_page(response, 30)) == 20


@pytest.mark.parametrize("course_id", ["42", "9223372036854775808"])
def test_unknown_course_matches_openapi_error(test_engine: Engine, course_id: str) -> None:
    response = get(create_app(test_engine), f"/api/tasks?course_id={course_id}")
    assert (
        assert_error(response, 404)
        == TASKS["responses"]["404"]["content"]["application/json"]["example"]
    )


@pytest.mark.parametrize("course_id", ["", "abc", "0", "-1", "1.5"])
def test_invalid_course_matches_openapi_error(test_engine: Engine, course_id: str) -> None:
    response = get(create_app(test_engine), f"/api/tasks?course_id={course_id}")
    assert (
        assert_error(response, 422)
        == TASKS["responses"]["422"]["content"]["application/json"]["example"]
    )


@pytest.mark.parametrize("query", ["limit=0", "limit=101", "limit=1.5", "offset=-1", "offset=x"])
def test_invalid_pagination_returns_validation_error(test_engine: Engine, query: str) -> None:
    response = get(create_app(test_engine), f"/api/tasks?{query}")
    assert assert_error(response, 422)["code"] == "VALIDATION_ERROR"


def test_storage_failure_matches_openapi_error(test_engine: Engine) -> None:
    with test_engine.begin() as connection:
        Task.__table__.drop(connection)

    response = get(create_app(test_engine), "/api/tasks")
    assert (
        assert_error(response, 500)
        == TASKS["responses"]["500"]["content"]["application/json"]["example"]
    )
