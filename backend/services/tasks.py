from collections.abc import Sequence

from sqlalchemy import Engine
from sqlalchemy.orm import Session

from backend.models import Course, Task
from backend.models.study import TaskStatus
from backend.repository import tasks as repository
from backend.schemas.tasks import CourseCreate, TaskCreate, TaskPatch, TaskQuery, TaskSummary


class CourseNotFoundError(LookupError):
    """Запрос ссылается на отсутствующую дисциплину."""


class TaskNotFoundError(LookupError):
    """Запрошенная задача отсутствует."""


def _require_course(session: Session, course_id: int | None) -> None:
    if course_id is not None and not repository.course_exists(session, course_id):
        raise CourseNotFoundError


def _require_task(session: Session, task_id: int) -> Task:
    task = repository.find_task(session, task_id)
    if task is None:
        raise TaskNotFoundError
    return task


def list_tasks(
    engine: Engine, course_id: int | None, limit: int, offset: int, status: TaskStatus | None = None
) -> tuple[Sequence[Task], int]:
    """FR-005, FR-006. Читает страницу и счётчик в одном снимке SQLite."""
    query = TaskQuery(course_id=course_id, limit=limit, offset=offset, status=status)
    with Session(engine, expire_on_commit=False) as session, session.begin():
        repository.ensure_sqlite_read_transaction(session)
        _require_course(session, query.course_id)
        return repository.read_task_page(
            session, query.course_id, query.limit, query.offset, query.status
        )


def create_task(engine: Engine, task: TaskCreate) -> Task:
    """FR-002. Сохраняет новую задачу для существующей дисциплины."""
    with Session(engine, expire_on_commit=False) as session, session.begin():
        repository.begin_write(session)
        _require_course(session, task.course_id)
        return repository.add_task(session, Task(**task.model_dump()))


def update_task(engine: Engine, task_id: int, patch: TaskPatch) -> Task:
    """FR-003. Применяет только переданные поля к существующей задаче."""
    with Session(engine, expire_on_commit=False) as session, session.begin():
        repository.begin_write(session)
        task = _require_task(session, task_id)
        _require_course(session, patch.course_id)
        for field, value in patch.model_dump(exclude_unset=True).items():
            setattr(task, field, value)
        return task


def delete_task(engine: Engine, task_id: int) -> None:
    """FR-004. Удаляет существующую задачу."""
    with Session(engine) as session, session.begin():
        repository.begin_write(session)
        repository.remove_task(session, _require_task(session, task_id))


def summarize_tasks(engine: Engine, course_id: int | None) -> TaskSummary:
    """FR-007. Считает задачи по статусам вне пагинации и фильтра статуса."""
    with Session(engine) as session, session.begin():
        repository.ensure_sqlite_read_transaction(session)
        _require_course(session, course_id)
        counts = repository.count_by_status(session, course_id)
        return TaskSummary(
            todo=counts.get("todo", 0),
            in_progress=counts.get("in_progress", 0),
            done=counts.get("done", 0),
            total=sum(counts.values()),
        )


def list_courses(engine: Engine) -> Sequence[Course]:
    """FR-008. Возвращает дисциплины для выбора в форме и фильтре."""
    with Session(engine, expire_on_commit=False) as session, session.begin():
        return repository.read_courses(session)


def create_course(engine: Engine, course: CourseCreate) -> Course:
    """FR-008. Создаёт дисциплину для последующего назначения задач."""
    with Session(engine, expire_on_commit=False) as session, session.begin():
        return repository.add_course(session, Course(name=course.name))
