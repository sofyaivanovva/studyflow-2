from collections.abc import Sequence

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend.models import Course, Task

SQLITE_MAX_INTEGER = (1 << 63) - 1


def ensure_sqlite_read_transaction(session: Session) -> None:
    """Открывает транзакцию на уровне SQLite до первого чтения при legacy-режиме."""
    connection = session.connection()
    if not connection.connection.driver_connection.in_transaction:
        connection.exec_driver_sql("BEGIN")


def course_exists(session: Session, course_id: int) -> bool:
    return course_id <= SQLITE_MAX_INTEGER and session.get(Course, course_id) is not None


def read_task_page(
    session: Session, course_id: int | None, limit: int, offset: int
) -> tuple[Sequence[Task], int]:
    criteria = () if course_id is None else (Task.course_id == course_id,)
    total = session.scalar(select(func.count()).select_from(Task).where(*criteria)) or 0
    if offset >= total:
        return [], total

    page = (
        select(Task)
        .where(*criteria)
        .order_by(Task.due_at.asc().nulls_last(), Task.id.asc())
        .limit(limit)
        .offset(offset)
    )
    return session.scalars(page).all(), total
