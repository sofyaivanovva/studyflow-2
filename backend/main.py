import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.engine import Engine

from backend.api.errors import register_error_handlers
from backend.api.router import router
from backend.config import Settings
from backend.database import create_sqlite_engine
from backend.models import Base


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    logging.getLogger("backend").setLevel(app.state.settings.log_level)
    engine = app.state.engine
    try:
        Base.metadata.create_all(engine)
        yield
    finally:
        engine.dispose()


def create_app(database_engine: Engine | None = None, settings: Settings | None = None) -> FastAPI:
    settings = settings if settings is not None else Settings()
    app = FastAPI(title="StudyFlow", lifespan=lifespan)
    app.state.settings = settings
    app.state.engine = (
        database_engine
        if database_engine is not None
        else create_sqlite_engine(settings.database_url)
    )
    if settings.cors_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=[str(origin).rstrip("/") for origin in settings.cors_origins],
            allow_methods=["GET"],
            expose_headers=["X-Total-Count"],
        )
    register_error_handlers(app)
    app.include_router(router, prefix=settings.api_prefix)
    return app


app = create_app()
