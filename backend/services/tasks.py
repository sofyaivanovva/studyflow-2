from collections.abc import Sequence

from sqlalchemy import Engine
from sqlalchemy.orm import Session

from backend.models import Task
from backend.repository.tasks import course_exists, ensure_sqlite_read_transaction, read_task_page
from backend.schemas.tasks import TaskQuery


class CourseNotFoundError(LookupError):
    """Фильтр ссылается на отсутствующую дисциплину."""


def list_tasks(
    engine: Engine, course_id: int | None, limit: int, offset: int
) -> tuple[Sequence[Task], int]:
    """FR-005. Проверяет параметры и читает страницу и счётчик в одном снимке SQLite."""
    query = TaskQuery(course_id=course_id, limit=limit, offset=offset)
    with Session(engine, expire_on_commit=False) as session, session.begin():
        ensure_sqlite_read_transaction(session)
        if query.course_id is not None and not course_exists(session, query.course_id):
            raise CourseNotFoundError
        return read_task_page(session, query.course_id, query.limit, query.offset)
