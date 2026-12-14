from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from sqlalchemy.engine import Engine

from backend.api.errors import register_error_handlers
from backend.api.router import router
from backend.database import engine
from backend.models import Base


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    engine = app.state.engine
    try:
        Base.metadata.create_all(engine)
        yield
    finally:
        engine.dispose()


def create_app(database_engine: Engine) -> FastAPI:
    app = FastAPI(title="StudyFlow", lifespan=lifespan)
    app.state.engine = database_engine
    register_error_handlers(app)
    app.include_router(router)
    return app


app = create_app(engine)
