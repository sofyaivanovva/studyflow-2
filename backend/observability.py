import json
import logging
import re
import sys
from datetime import UTC, datetime
from pathlib import Path
from time import perf_counter
from uuid import uuid4

from fastapi import Request, Response
from starlette.middleware.base import RequestResponseEndpoint

from backend.api.errors import internal_error

REQUEST_ID_HEADER = "X-Request-ID"
_UUID = re.compile(r"[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}", re.IGNORECASE | re.ASCII)
logger = logging.getLogger("studyflow")


class RequestLogFormatter(logging.Formatter):
    def __init__(self, *, json_output: bool) -> None:
        super().__init__()
        self.json_output = json_output

    def format(self, record: logging.LogRecord) -> str:
        timestamp = datetime.fromtimestamp(record.created, UTC).isoformat()
        fields = getattr(record, "fields", {})
        if self.json_output:
            return json.dumps(
                {
                    "timestamp": timestamp,
                    "level": record.levelname,
                    "message": record.getMessage(),
                    **fields,
                },
                ensure_ascii=False,
            )
        suffix = " ".join(f"{key}={value}" for key, value in fields.items())
        return f"{timestamp} {record.levelname} {record.getMessage()} {suffix}".rstrip()


def configure_logging(level: str, *, json_output: bool) -> None:
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(RequestLogFormatter(json_output=json_output))
    for name in ("studyflow", "uvicorn", "uvicorn.error"):
        target = logging.getLogger(name)
        target.handlers[:] = [handler]
        target.propagate = False
        target.setLevel(level)
    # Uvicorn access logs include the raw query string.
    logging.getLogger("uvicorn.access").disabled = True


def _traceback_frames(error: Exception) -> list[str]:
    frames = []
    current = error.__traceback__
    while current is not None:
        code = current.tb_frame.f_code
        # Exception messages, source snippets and locals can contain request data or secrets.
        frames.append(f"{Path(code.co_filename).name}:{current.tb_lineno} in {code.co_name}")
        current = current.tb_next
    return frames


async def log_request(request: Request, call_next: RequestResponseEndpoint) -> Response:
    supplied_id = request.headers.get(REQUEST_ID_HEADER, "")
    request_id = supplied_id if _UUID.fullmatch(supplied_id) else str(uuid4())
    request.state.request_id = request_id
    started = perf_counter()
    frames = None
    try:
        response = await call_next(request)
    except Exception as error:  # noqa: BLE001 — граница HTTP скрывает детали исключения.
        frames = _traceback_frames(error)
        response = internal_error(request)

    response.headers[REQUEST_ID_HEADER] = request_id
    route = request.scope.get("route")
    template = getattr(route, "path", None)
    path = (template if request.path_params else request.url.path) if template else "[unmatched]"
    fields = {
        "method": request.method,
        "path": path,
        "status": response.status_code,
        "duration_ms": round((perf_counter() - started) * 1000, 3),
        "request_id": request_id,
    }
    if frames is not None:
        logger.error("request_failed", extra={"fields": {**fields, "traceback": frames}})
    else:
        logger.info("request", extra={"fields": fields})
    return response
