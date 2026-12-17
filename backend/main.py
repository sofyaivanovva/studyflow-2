from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from time import monotonic

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.engine import Engine

from backend import __version__
from backend.api.errors import register_error_handlers
from backend.api.router import router
from backend.config import Settings
from backend.database import DatabaseReadiness, create_sqlite_engine
from backend.observability import REQUEST_ID_HEADER, configure_logging, log_request, logger


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    try:
        if not app.state.database_readiness.check():
            logger.warning("database_not_ready")
        yield
    finally:
        app.state.engine.dispose()


def create_app(database_engine: Engine | None = None, settings: Settings | None = None) -> FastAPI:
    settings = settings if settings is not None else Settings()
    app = FastAPI(title="StudyFlow", version=__version__, lifespan=lifespan)
    app.state.started_at = monotonic()
    app.state.settings = settings
    app.state.engine = (
        database_engine
        if database_engine is not None
        else create_sqlite_engine(settings.database_url)
    )
    app.state.database_readiness = DatabaseReadiness(app.state.engine)
    if settings.cors_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=[str(origin).rstrip("/") for origin in settings.cors_origins],
            allow_methods=["GET", "POST", "PATCH", "DELETE"],
            allow_headers=[REQUEST_ID_HEADER],
            expose_headers=["X-Total-Count", REQUEST_ID_HEADER],
        )
    register_error_handlers(app)
    app.include_router(router, prefix=settings.api_prefix)
    app.middleware("http")(log_request)
    return app


settings = Settings()
configure_logging(settings.log_level, json_output=settings.app_env == "production")
app = create_app(settings=settings)
