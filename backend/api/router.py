from collections.abc import Sequence
from datetime import UTC, datetime
from time import monotonic
from typing import Annotated, Literal

from fastapi import APIRouter, Path, Query, Request, Response
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field

from backend.api.errors import ErrorResponse, error_response
from backend.models import Course, Task
from backend.observability import REQUEST_ID_HEADER
from backend.schemas.tasks import (
    CourseCreate,
    CourseResponse,
    TaskCreate,
    TaskPatch,
    TaskQuery,
    TaskResponse,
    TaskSummary,
    TaskSummaryQuery,
)
from backend.services import tasks as service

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
        "FR-005, FR-006. Фильтрует задачи по дисциплине и статусу, "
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
    openapi_extra={"x-fr-id": "FR-005", "x-fr-ids": ["FR-005", "FR-006"]},
)
def list_tasks(
    request: Request, response: Response, query: Annotated[TaskQuery, Query()]
) -> Sequence[Task]:
    tasks, total = service.list_tasks(
        request.app.state.engine, query.course_id, query.limit, query.offset, query.status
    )
    response.headers["X-Total-Count"] = str(total)
    return tasks


_VALIDATION = {
    "model": ErrorResponse[Literal["VALIDATION_ERROR"]],
    "description": "Некорректные данные запроса",
}
_COURSE_NOT_FOUND = {
    "model": ErrorResponse[Literal["COURSE_NOT_FOUND"]],
    "description": "Дисциплина не найдена",
}
_INTERNAL = {"model": ErrorResponse[Literal["INTERNAL_ERROR"]], "description": "Внутренняя ошибка"}
TaskId = Annotated[int, Path(ge=1)]


@router.post(
    "/tasks",
    operation_id="create_task",
    summary="Создать учебную задачу",
    description="FR-002. Сохраняет задачу и возвращает её с присвоенным ID.",
    status_code=201,
    response_model=TaskResponse,
    responses={404: _COURSE_NOT_FOUND, 422: _VALIDATION, 500: _INTERNAL},
    openapi_extra={"x-fr-id": "FR-002"},
)
def create_task(request: Request, body: TaskCreate) -> Task:
    return service.create_task(request.app.state.engine, body)


@router.get(
    "/tasks/summary",
    operation_id="summarize_tasks",
    summary="Получить сводку по статусам",
    description="FR-007. Считает задачи по статусам для всех дисциплин или для одной дисциплины.",
    responses={404: _COURSE_NOT_FOUND, 422: _VALIDATION, 500: _INTERNAL},
    openapi_extra={"x-fr-id": "FR-007"},
)
def summarize_tasks(request: Request, query: Annotated[TaskSummaryQuery, Query()]) -> TaskSummary:
    return service.summarize_tasks(request.app.state.engine, query.course_id)


@router.patch(
    "/tasks/{task_id}",
    operation_id="update_task",
    summary="Изменить учебную задачу",
    description="FR-003. Сохраняет переданные поля. Значение null очищает дедлайн.",
    response_model=TaskResponse,
    responses={
        404: {
            "model": ErrorResponse[Literal["TASK_NOT_FOUND", "COURSE_NOT_FOUND"]],
            "description": "Задача или дисциплина не найдена",
        },
        422: _VALIDATION,
        500: _INTERNAL,
    },
    openapi_extra={"x-fr-id": "FR-003"},
)
def update_task(request: Request, task_id: TaskId, body: TaskPatch) -> Task:
    return service.update_task(request.app.state.engine, task_id, body)


@router.delete(
    "/tasks/{task_id}",
    operation_id="delete_task",
    summary="Удалить учебную задачу",
    description="FR-004. Удаляет задачу; успешный ответ без тела.",
    status_code=204,
    response_class=Response,
    responses={
        404: {
            "model": ErrorResponse[Literal["TASK_NOT_FOUND"]],
            "description": "Задача не найдена",
        },
        422: _VALIDATION,
        500: _INTERNAL,
    },
    openapi_extra={"x-fr-id": "FR-004"},
)
def delete_task(request: Request, task_id: TaskId) -> Response:
    service.delete_task(request.app.state.engine, task_id)
    return Response(status_code=204)


@router.get(
    "/courses",
    operation_id="list_courses",
    summary="Получить дисциплины",
    description="FR-008. Возвращает дисциплины в порядке ID.",
    response_model=list[CourseResponse],
    responses={500: _INTERNAL},
    openapi_extra={"x-fr-id": "FR-008"},
)
def list_courses(request: Request) -> Sequence[Course]:
    return service.list_courses(request.app.state.engine)


@router.post(
    "/courses",
    operation_id="create_course",
    summary="Создать дисциплину",
    description="FR-008. Создаёт дисциплину для назначения учебных задач.",
    status_code=201,
    response_model=CourseResponse,
    responses={422: _VALIDATION, 500: _INTERNAL},
    openapi_extra={"x-fr-id": "FR-008"},
)
def create_course(request: Request, body: CourseCreate) -> Course:
    return service.create_course(request.app.state.engine, body)
