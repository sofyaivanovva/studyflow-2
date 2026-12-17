from typing import Generic, TypeVar

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict
from starlette.exceptions import HTTPException

from backend.services.tasks import CourseNotFoundError, TaskNotFoundError

ErrorCode = TypeVar("ErrorCode", bound=str)


class ErrorResponse(BaseModel, Generic[ErrorCode]):
    model_config = ConfigDict(extra="forbid")

    detail: str
    code: ErrorCode


def error_response(status: int, detail: str, code: str) -> JSONResponse:
    body = ErrorResponse[str](detail=detail, code=code)
    return JSONResponse(status_code=status, content=body.model_dump())


async def validation_error(_: Request, exception: RequestValidationError) -> JSONResponse:
    messages = {
        ("query", "course_id"): "course_id должен быть положительным целым числом",
        ("query", "status"): "status: выберите допустимый статус",
        ("path", "task_id"): "task_id: укажите положительное целое число",
        ("body", "title"): "title: введите название от 1 до 200 символов",
        ("body", "name"): "name: введите название от 1 до 100 символов",
        ("body", "course_id"): "course_id: выберите дисциплину",
        ("body", "status"): "status: выберите допустимый статус",
        ("body", "due_at"): "due_at: укажите дату и время с часовым поясом",
        ("query", "limit"): "limit должен быть целым числом от 1 до 100",
        ("query", "offset"): "offset должен быть неотрицательным целым числом",
    }
    location = tuple(exception.errors()[0]["loc"][:2])
    detail = messages.get(location, "Некорректные данные запроса")
    return error_response(422, detail, "VALIDATION_ERROR")


async def course_not_found(_: Request, __: CourseNotFoundError) -> JSONResponse:
    return error_response(404, "Дисциплина не найдена", "COURSE_NOT_FOUND")


async def task_not_found(_: Request, __: TaskNotFoundError) -> JSONResponse:
    return error_response(404, "Задача не найдена", "TASK_NOT_FOUND")


async def http_error(_: Request, exception: HTTPException) -> JSONResponse:
    code = {404: "NOT_FOUND", 405: "METHOD_NOT_ALLOWED"}.get(exception.status_code, "HTTP_ERROR")
    response = error_response(exception.status_code, str(exception.detail), code)
    if exception.headers:
        response.headers.update(exception.headers)
    return response


def internal_error(request: Request) -> JSONResponse:
    operation_id = getattr(request.scope.get("route"), "operation_id", None)
    detail = "Не удалось загрузить задачи" if operation_id == "list_tasks" else "Внутренняя ошибка"
    return error_response(500, detail, "INTERNAL_ERROR")


def register_error_handlers(app: FastAPI) -> None:
    app.add_exception_handler(RequestValidationError, validation_error)
    app.add_exception_handler(CourseNotFoundError, course_not_found)
    app.add_exception_handler(TaskNotFoundError, task_not_found)
    app.add_exception_handler(HTTPException, http_error)
