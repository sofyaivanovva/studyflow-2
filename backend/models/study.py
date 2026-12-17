from datetime import UTC, datetime
from typing import Literal

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, Integer, String
from sqlalchemy.engine import Dialect
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column
from sqlalchemy.types import TypeDecorator

TaskStatus = Literal["todo", "in_progress", "done"]


class UTCDateTime(TypeDecorator[datetime]):
    """Хранит дедлайны в SQLite как UTC и восстанавливает часовой пояс при чтении."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value: datetime | None, dialect: Dialect) -> datetime | None:
        if value is None:
            return None
        if value.utcoffset() is None:
            raise ValueError("У дедлайна должен быть указан часовой пояс")
        return value.astimezone(UTC).replace(tzinfo=None)

    def process_result_value(self, value: datetime | None, dialect: Dialect) -> datetime | None:
        return value.replace(tzinfo=UTC) if value is not None else None


class Base(DeclarativeBase):
    pass


class Course(Base):
    __tablename__ = "courses"
    __table_args__ = (
        CheckConstraint("id > 0", name="ck_courses_positive_id"),
        CheckConstraint("length(name) BETWEEN 1 AND 100", name="ck_courses_name_length"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)

    name: Mapped[str] = mapped_column(String(100), server_default="Дисциплина")


class Task(Base):
    __tablename__ = "tasks"
    __table_args__ = (
        CheckConstraint("id > 0", name="ck_tasks_positive_id"),
        CheckConstraint("length(title) BETWEEN 1 AND 200", name="ck_tasks_title_length"),
        CheckConstraint("status IN ('todo', 'in_progress', 'done')", name="ck_tasks_status"),
        Index("ix_tasks_course_due_id", "course_id", "due_at", "id"),
        Index("ix_tasks_due_id", "due_at", "id"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    course_id: Mapped[int] = mapped_column(ForeignKey("courses.id", ondelete="RESTRICT"))
    title: Mapped[str] = mapped_column(String(200), server_default="Учебная задача")
    status: Mapped[TaskStatus] = mapped_column(String(11), server_default="todo")
    due_at: Mapped[datetime | None] = mapped_column(UTCDateTime())
