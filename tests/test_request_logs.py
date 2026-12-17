import json
import logging
from io import StringIO
from pathlib import Path
from typing import Annotated

import pytest
from fastapi import Body
from fastapi.testclient import TestClient
from sqlalchemy import Column, Integer, MetaData, String, Table, insert, select

from backend.database import create_sqlite_engine
from backend.main import create_app
from backend.observability import RequestLogFormatter, logger


@pytest.mark.parametrize("json_output", [False, True])
def test_task_title_query_and_exception_details_stay_out_of_logs(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, json_output: bool
) -> None:
    title = "Иван Петров, ivan@example.com"
    request_id = "d72cd942-e22b-40ae-9b26-e7561709c7f7"
    engine = create_sqlite_engine(f"sqlite:///{tmp_path / 'request-logs.sqlite3'}")
    metadata = MetaData()
    tasks = Table(
        "log_test_tasks", metadata, Column("id", Integer, primary_key=True), Column("title", String)
    )
    metadata.create_all(engine)
    app = create_app(engine)

    @app.post("/log-test/tasks", status_code=201)
    def create_test_task(task_title: Annotated[str, Body(embed=True)]) -> dict[str, int]:
        with engine.begin() as connection:
            connection.execute(insert(tasks).values(id=1, title=task_title))
        return {"id": 1}

    @app.get("/log-test/unexpected")
    def raise_test_error() -> None:
        raise RuntimeError(title)

    stream = StringIO()
    handler = logging.StreamHandler(stream)
    handler.setFormatter(RequestLogFormatter(json_output=json_output))
    monkeypatch.setattr(logger, "handlers", [handler])
    monkeypatch.setattr(logger, "level", logging.INFO)
    with TestClient(app) as client:
        task = client.post(
            "/log-test/tasks",
            params={"title": title},
            json={"task_title": title},
            headers={"X-Request-ID": request_id},
        )
        assert task.status_code == 201
        failure = client.get("/log-test/unexpected", headers={"X-Request-ID": request_id})
        assert failure.status_code == 500
        assert failure.headers["X-Request-ID"] == request_id
        assert failure.json() == {"detail": "Внутренняя ошибка", "code": "INTERNAL_ERROR"}
        with engine.connect() as connection:
            assert connection.scalar(select(tasks.c.title)) == title

    output = stream.getvalue()
    assert "Иван Петров" not in output
    assert "ivan@example.com" not in output
    assert "?" not in output
    created_line, failed_line = output.splitlines()
    if not json_output:
        assert "method=POST path=/log-test/tasks status=201" in created_line
        assert f"request_id={request_id}" in created_line
        assert "traceback=" in failed_line and "raise_test_error" in failed_line
        return
    created, failed = map(json.loads, (created_line, failed_line))
    assert created["method"] == "POST"
    assert created["path"] == "/log-test/tasks"
    assert created["status"] == 201
    assert created["duration_ms"] >= 0
    assert created["request_id"] == failed["request_id"] == request_id
    assert failed["status"] == 500
    assert any("raise_test_error" in frame for frame in failed["traceback"])
