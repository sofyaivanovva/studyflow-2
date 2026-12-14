from fastapi import FastAPI

from backend.api.router import router
from backend.database import engine

app = FastAPI(title="StudyFlow")
app.state.engine = engine
app.include_router(router)
