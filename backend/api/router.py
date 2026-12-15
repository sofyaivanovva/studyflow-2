from collections.abc import Sequence
from typing import Annotated, Literal

from fastapi import APIRouter, Query, Request, Response
from pydantic import BaseModel, ConfigDict

from backend.api.errors import ErrorResponse
from backend.models import Task
from backend.schemas.tasks import TaskQuery, TaskResponse
from backend.services.tasks import list_tasks as list_task_page

router = APIRouter(prefix="/api")


class HealthResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["ok"]


@router.get(
    "/health",
    operation_id="get_health",
    summary="Проверить доступность API",
    description="[FR-001](/docs#/default/get_health). Возвращает статус процесса API.",
    openapi_extra={"x-fr-id": "FR-001"},
)
def health() -> HealthResponse:
    return HealthResponse(status="ok")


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
