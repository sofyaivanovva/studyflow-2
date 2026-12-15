from collections.abc import Sequence

from sqlalchemy import Engine
from sqlalchemy.orm import Session

from backend.models import Task
from backend.repository.tasks import course_exists, ensure_sqlite_read_transaction, read_task_page


class CourseNotFoundError(LookupError):
    """Фильтр ссылается на отсутствующую дисциплину."""


def list_tasks(
    engine: Engine, course_id: int | None, limit: int, offset: int
) -> tuple[Sequence[Task], int]:
    """FR-005. Возвращает страницу задач и число совпадений в одном снимке SQLite."""
    with Session(engine, expire_on_commit=False) as session, session.begin():
        ensure_sqlite_read_transaction(session)
        if course_id is not None and not course_exists(session, course_id):
            raise CourseNotFoundError
        return read_task_page(session, course_id, limit, offset)
