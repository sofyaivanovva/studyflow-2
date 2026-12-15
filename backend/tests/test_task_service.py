from pathlib import Path

from sqlalchemy import event, insert

from backend.database import create_sqlite_engine
from backend.models import Base, Course, Task
from backend.services.tasks import list_tasks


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
