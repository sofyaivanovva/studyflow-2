from collections.abc import Sequence

from sqlalchemy import ColumnElement, func, select
from sqlalchemy.orm import Session

from backend.models import Course, Task
from backend.models.study import TaskStatus

SQLITE_MAX_INTEGER = (1 << 63) - 1


def ensure_sqlite_read_transaction(session: Session) -> None:
    """Открывает транзакцию на уровне SQLite до первого чтения при legacy-режиме."""
    connection = session.connection()
    if not connection.connection.driver_connection.in_transaction:
        connection.exec_driver_sql("BEGIN")


def course_exists(session: Session, course_id: int) -> bool:
    return course_id <= SQLITE_MAX_INTEGER and session.get(Course, course_id) is not None


def read_task_page(
    session: Session, course_id: int | None, limit: int, offset: int, status: TaskStatus | None
) -> tuple[Sequence[Task], int]:
    criteria = _criteria(course_id, status)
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


def _criteria(course_id: int | None, status: TaskStatus | None) -> list[ColumnElement[bool]]:
    conditions = []
    if course_id is not None:
        conditions.append(Task.course_id == course_id)
    if status is not None:
        conditions.append(Task.status == status)
    return conditions


def find_task(session: Session, task_id: int) -> Task | None:
    return session.get(Task, task_id) if task_id <= SQLITE_MAX_INTEGER else None


def add_task(session: Session, task: Task) -> Task:
    session.add(task)
    session.flush()
    return task


def remove_task(session: Session, task: Task) -> None:
    session.delete(task)


def count_by_status(session: Session, course_id: int | None) -> dict[TaskStatus, int]:
    counts = session.execute(
        select(Task.status, func.count()).where(*_criteria(course_id, None)).group_by(Task.status)
    )
    return {status: count for status, count in counts}


def read_courses(session: Session) -> Sequence[Course]:
    return session.scalars(select(Course).order_by(Course.id)).all()


def add_course(session: Session, course: Course) -> Course:
    session.add(course)
    session.flush()
    return course


def begin_write(session: Session) -> None:
    """Резервирует запись до чтения изменяемой задачи."""
    session.connection().exec_driver_sql("BEGIN IMMEDIATE")
