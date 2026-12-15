from datetime import UTC, datetime
from typing import Annotated

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, field_validator
from pydantic.json_schema import SkipJsonSchema


class TaskQuery(BaseModel):
    course_id: Annotated[int, Field(ge=1)] | SkipJsonSchema[None] = Field(
        default=None, description="ID дисциплины"
    )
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
    due_at: AwareDatetime | None = Field(
        description="Дедлайн в ISO 8601 UTC с суффиксом Z или null, если дедлайна нет.",
        json_schema_extra={"pattern": "Z$"},
    )

    @field_validator("due_at")
    @classmethod
    def normalize_deadline(cls, value: datetime | None) -> datetime | None:
        return value.astimezone(UTC) if value is not None else None
