from collections.abc import Sequence

from sqlalchemy import Engine

from backend.models import Task
from backend.repository.tasks import course_exists, read_task_page, task_read_session


class CourseNotFoundError(LookupError):
    """Фильтр ссылается на отсутствующую дисциплину."""


def list_tasks(
    engine: Engine, course_id: int | None, limit: int, offset: int
) -> tuple[Sequence[Task], int]:
    with task_read_session(engine) as session:
        if course_id is not None and not course_exists(session, course_id):
            raise CourseNotFoundError
        return read_task_page(session, course_id, limit, offset)
