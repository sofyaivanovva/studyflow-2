from collections.abc import Iterator
from datetime import UTC, datetime
from pathlib import Path

import pytest
from pydantic import ValidationError
from sqlalchemy import Engine, event, insert

from backend.database import create_sqlite_engine
from backend.models import Base, Course, Task
from backend.services.tasks import list_tasks


@pytest.fixture
def task_engine(tmp_path: Path) -> Iterator[Engine]:
    engine = create_sqlite_engine(f"sqlite:///{tmp_path / 'studyflow.db'}")
    try:
        with engine.begin() as connection:
            Base.metadata.create_all(connection)
            connection.execute(insert(Course), [{"id": 3}, {"id": 4}])
            early = datetime(2027, 1, 10, 12, tzinfo=UTC)
            late = datetime(2027, 1, 11, 12, tzinfo=UTC)
            connection.execute(
                insert(Task),
                [
                    {"id": 14, "course_id": 3, "due_at": None},
                    {"id": 11, "course_id": 3, "due_at": early},
                    {"id": 10, "course_id": 3, "due_at": early},
                    {"id": 12, "course_id": 4, "due_at": late},
                    {"id": 13, "course_id": 3, "due_at": None},
                ],
            )
        yield engine
    finally:
        engine.dispose()


def test_fr005_filters_tasks_by_course(task_engine: Engine) -> None:
    tasks, total = list_tasks(task_engine, course_id=3, limit=20, offset=0)

    assert {task.id for task in tasks} == {10, 11, 13, 14}
    assert {task.course_id for task in tasks} == {3}
    assert total == 4


def test_fr005_orders_by_deadline_then_id_with_nulls_last(task_engine: Engine) -> None:
    tasks, total = list_tasks(task_engine, course_id=None, limit=20, offset=0)

    assert [task.id for task in tasks] == [10, 11, 12, 13, 14]
    assert total == 5


def test_fr005_rejects_limit_above_one_hundred(task_engine: Engine) -> None:
    with pytest.raises(ValidationError) as error:
        list_tasks(task_engine, course_id=3, limit=101, offset=0)

    assert error.value.errors()[0]["loc"] == ("limit",)


def test_fr005_empty_page_preserves_filtered_total(task_engine: Engine) -> None:
    tasks, total = list_tasks(task_engine, course_id=3, limit=100, offset=5)

    assert tasks == []
    assert total == 4


def test_fr005_count_and_page_share_snapshot_during_insert(tmp_path: Path) -> None:
    engine = create_sqlite_engine(f"sqlite:///{tmp_path / 'studyflow.db'}")
    try:
        with engine.begin() as connection:
            assert connection.exec_driver_sql("PRAGMA journal_mode=WAL").scalar_one() == "wal"
            Base.metadata.create_all(connection)
            connection.execute(insert(Course).values(id=3))
            connection.execute(insert(Task).values(id=1, course_id=3))

        def _insert_after_count(_connection, _cursor, statement, *_args):
            if statement.startswith("SELECT count("):
                with engine.begin() as writer:
                    writer.execute(insert(Task).values(id=2, course_id=3))

        event.listen(engine, "after_cursor_execute", _insert_after_count)
        tasks, total = list_tasks(engine, course_id=3, limit=20, offset=0)
        event.remove(engine, "after_cursor_execute", _insert_after_count)
        assert total == 1
        assert [task.id for task in tasks] == [1]

        tasks, total = list_tasks(engine, course_id=3, limit=20, offset=0)
        assert total == 2
        assert [task.id for task in tasks] == [1, 2]
    finally:
        engine.dispose()
