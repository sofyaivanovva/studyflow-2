from collections.abc import Sequence
from datetime import UTC, datetime
from time import monotonic
from typing import Annotated, Literal

from fastapi import APIRouter, Query, Request, Response
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field

from backend.api.errors import ErrorResponse, error_response
from backend.models import Task
from backend.observability import REQUEST_ID_HEADER
from backend.schemas.tasks import TaskQuery, TaskResponse
from backend.services.tasks import list_tasks as list_task_page

router = APIRouter()
_REQUEST_ID_HEADERS = {
    REQUEST_ID_HEADER: {
        "description": "Идентификатор запроса.",
        "required": True,
        "schema": {"type": "string", "format": "uuid"},
    }
}
_REQUEST_ID_PARAMETER = {
    "name": REQUEST_ID_HEADER,
    "in": "header",
    "required": False,
    "description": "UUID запроса. Для отсутствующего или некорректного значения создаётся новый.",
    "schema": {"type": "string"},
}


class HealthResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["ok"]
    version: str
    uptime_seconds: int = Field(ge=0)
    timestamp: AwareDatetime = Field(json_schema_extra={"pattern": "Z$"})


class ReadinessResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["ready"]


@router.get(
    "/health",
    operation_id="get_health",
    summary="Проверить доступность API",
    description="[FR-001](/docs#/default/get_health). Проверяет процесс без обращения к SQLite.",
    responses={200: {"headers": _REQUEST_ID_HEADERS}},
    openapi_extra={"x-fr-id": "FR-001", "parameters": [_REQUEST_ID_PARAMETER]},
)
def health(request: Request) -> HealthResponse:
    return HealthResponse(
        status="ok",
        version=request.app.version,
        uptime_seconds=int(monotonic() - request.app.state.started_at),
        timestamp=datetime.now(UTC),
    )


@router.get(
    "/health/ready",
    operation_id="get_readiness",
    summary="Проверить готовность API",
    description="[FR-001](/docs#/default/get_readiness). Проверяет соединение с SQLite.",
    response_model=ReadinessResponse,
    responses={
        200: {"headers": _REQUEST_ID_HEADERS},
        503: {
            "model": ErrorResponse[Literal["DATABASE_UNAVAILABLE"]],
            "description": "Хранилище недоступно",
            "headers": _REQUEST_ID_HEADERS,
        },
    },
    openapi_extra={"x-fr-id": "FR-001", "parameters": [_REQUEST_ID_PARAMETER]},
)
def readiness(request: Request) -> ReadinessResponse | Response:
    if not request.app.state.database_readiness.check():
        return error_response(503, "Хранилище недоступно", "DATABASE_UNAVAILABLE")
    return ReadinessResponse(status="ready")


@router.get(
    "/tasks",
    operation_id="list_tasks",
    summary="Получить страницу учебных задач",
    description=(
        "[FR-005](/docs#/default/list_tasks). Фильтрует задачи по дисциплине, "
        "сортирует по дедлайну и ID, помещает задачи без срока в конец. "
        "X-Total-Count показывает число совпадений до пагинации."
    ),
    response_model=list[TaskResponse],
    responses={
        200: {
            "headers": {
                "X-Total-Count": {
                    "description": "Число задач после фильтрации и до пагинации",
                    "required": True,
                    "schema": {"type": "integer", "minimum": 0},
                },
            },
        },
        404: {
            "model": ErrorResponse[Literal["COURSE_NOT_FOUND"]],
            "description": "Дисциплина не найдена",
        },
        422: {
            "model": ErrorResponse[Literal["VALIDATION_ERROR"]],
            "description": "Некорректные параметры запроса",
        },
        500: {
            "model": ErrorResponse[Literal["INTERNAL_ERROR"]],
            "description": "Не удалось загрузить задачи",
        },
    },
    openapi_extra={"x-fr-id": "FR-005"},
)
def list_tasks(
    request: Request, response: Response, query: Annotated[TaskQuery, Query()]
) -> Sequence[Task]:
    tasks, total = list_task_page(
        request.app.state.engine, query.course_id, query.limit, query.offset
    )
    response.headers["X-Total-Count"] = str(total)
    return tasks
