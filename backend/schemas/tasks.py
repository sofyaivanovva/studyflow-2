import re
from datetime import UTC, datetime
from typing import Annotated

from pydantic import (
    AfterValidator,
    AwareDatetime,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    StringConstraints,
    field_validator,
)
from pydantic.json_schema import SkipJsonSchema

from backend.models.study import TaskStatus

PositiveId = Annotated[int, Field(ge=1)]
WriteId = Annotated[int, Field(ge=1, strict=True)]
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
CourseName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
ISO_DATETIME = re.compile(
    r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]+)?(?:Z|[+-][0-9]{2}:[0-9]{2})"
)


def _validate_deadline(value: object) -> object:
    if isinstance(value, datetime):
        return value
    if not isinstance(value, str) or ISO_DATETIME.fullmatch(value) is None:
        raise ValueError("Укажите дату ISO 8601 с часовым поясом")
    return value


def _utc(value: datetime) -> datetime:
    return value.astimezone(UTC)


Deadline = Annotated[AwareDatetime, BeforeValidator(_validate_deadline), AfterValidator(_utc)]


class TaskQuery(BaseModel):
    course_id: Annotated[int, Field(ge=1)] | SkipJsonSchema[None] = Field(
        default=None, description="ID дисциплины"
    )
    status: TaskStatus | SkipJsonSchema[None] = None
    limit: int = Field(default=20, ge=1, le=100, description="Размер страницы")
    offset: int = Field(default=0, ge=0, description="Смещение после сортировки")

    @field_validator("course_id", "limit", "offset", mode="before")
    @classmethod
    def validate_query_integer(cls, value: object) -> object:
        if isinstance(value, str) and not (value.isascii() and value.isdecimal()):
            raise ValueError("Укажите целое число")
        return value


class TaskResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True, extra="forbid")

    id: Annotated[int, Field(ge=1, json_schema_extra={"format": "int64"})]
    course_id: Annotated[int, Field(ge=1, json_schema_extra={"format": "int64"})]
    title: Title
    status: TaskStatus
    due_at: Deadline | None = Field(
        description="Дедлайн в ISO 8601 UTC с суффиксом Z или null, если дедлайна нет.",
        json_schema_extra={"pattern": "Z$"},
    )


class TaskCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: Title
    course_id: WriteId
    status: TaskStatus = "todo"
    due_at: Deadline | None = None


class TaskPatch(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: Title | SkipJsonSchema[None] = None
    course_id: WriteId | SkipJsonSchema[None] = None
    status: TaskStatus | SkipJsonSchema[None] = None
    due_at: Deadline | None = None

    @field_validator("title", "course_id", "status")
    @classmethod
    def validate_non_null_updates(cls, value: object) -> object:
        if value is None:
            raise ValueError("Укажите значение")
        return value


class TaskSummaryQuery(BaseModel):
    course_id: PositiveId | SkipJsonSchema[None] = None

    @field_validator("course_id", mode="before")
    @classmethod
    def validate_course_id(cls, value: object) -> object:
        return TaskQuery.validate_query_integer(value)


class TaskSummary(BaseModel):
    model_config = ConfigDict(extra="forbid")

    todo: int = Field(ge=0)
    in_progress: int = Field(ge=0)
    done: int = Field(ge=0)
    total: int = Field(ge=0)


class CourseCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: CourseName


class CourseResponse(CourseCreate):
    model_config = ConfigDict(from_attributes=True, extra="forbid")

    id: PositiveId
