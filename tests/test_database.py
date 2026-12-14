from datetime import UTC, datetime, timedelta, timezone
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, insert, select
from sqlalchemy.exc import IntegrityError

from backend.database import create_sqlite_engine
from backend.main import create_app
from backend.models import Base, Course, Task


def test_sqlite_enforces_task_course_foreign_key(tmp_path: Path) -> None:
    engine = create_sqlite_engine(f"sqlite:///{tmp_path / 'studyflow.db'}")

    with TestClient(create_app(engine)):
        with engine.connect() as first, engine.connect() as second:
            assert first.exec_driver_sql("PRAGMA foreign_keys").scalar_one() == 1
            assert second.exec_driver_sql("PRAGMA foreign_keys").scalar_one() == 1

        with pytest.raises(IntegrityError), engine.begin() as connection:
            connection.execute(insert(Task).values(course_id=42))

        with engine.begin() as connection:
            connection.execute(insert(Course).values(id=3))
            connection.execute(insert(Task).values(id=7, course_id=3))

        with pytest.raises(IntegrityError), engine.begin() as connection:
            connection.execute(delete(Course).where(Course.id == 3))

        with engine.connect() as connection:
            assert connection.execute(select(Course.id)).scalar_one() == 3
            assert connection.execute(select(Task.course_id)).scalar_one() == 3


def test_task_deadline_round_trips_as_utc(tmp_path: Path) -> None:
    engine = create_sqlite_engine(f"sqlite:///{tmp_path / 'studyflow.db'}")
    try:
        Base.metadata.create_all(engine)
        local_deadline = datetime(2027, 1, 10, 17, 0, tzinfo=timezone(timedelta(hours=5)))

        with engine.begin() as connection:
            connection.execute(insert(Course).values(id=3))
            connection.execute(insert(Task).values(id=7, course_id=3, due_at=local_deadline))
            connection.execute(insert(Task).values(id=8, course_id=3))

        with engine.connect() as connection:
            deadlines = connection.execute(select(Task.due_at).order_by(Task.id)).scalars().all()
        assert deadlines == [datetime(2027, 1, 10, 12, 0, tzinfo=UTC), None]
        assert deadlines[0].tzinfo is UTC
    finally:
        engine.dispose()
