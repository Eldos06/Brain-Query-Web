"""FastAPI entry point and frontend hosting for BrainQuery."""

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from app.core.config import API_PREFIX, APP_NAME, DATA_DIR, PROJECT_DIR
from app.api.router import api_router
from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.models import Card, Deck, Group, Rating, Student, StudyReview  # noqa: F401 - registers models
from app.services.groups import seed_groups
from app.services.seed_decks import seed_decks
from app.services.study import import_legacy_study_data

FRONTEND_DIR = PROJECT_DIR / "frontend"
PAGES = {"/", "/dashboard", "/decks", "/progress", "/study", "/groups", "/cards/new", "/cards/edit"}


@asynccontextmanager
async def lifespan(_: FastAPI):
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_groups(db)
        seed_decks(db) 
        import_legacy_study_data(db)
    yield


app = FastAPI(title=APP_NAME, lifespan=lifespan)
app.include_router(api_router, prefix=API_PREFIX)
app.mount("/src", StaticFiles(directory=FRONTEND_DIR / "src"), name="frontend-source")
app.mount("/images", StaticFiles(directory=FRONTEND_DIR / "public" / "images"), name="frontend-images")


@app.exception_handler(RequestValidationError)
async def validation_error(_: Request, error: RequestValidationError) -> JSONResponse:
    message = error.errors()[0].get("msg", "Invalid request data.")
    return JSONResponse(status_code=400, content={"error": message})


@app.exception_handler(HTTPException)
async def http_error(_: Request, error: HTTPException) -> JSONResponse:
    return JSONResponse(status_code=error.status_code, content={"error": error.detail})


@app.get("/favicon.svg", include_in_schema=False)
def favicon() -> FileResponse:
    return FileResponse(FRONTEND_DIR / "public" / "favicon.svg")


@app.get("/{path:path}", include_in_schema=False)
def frontend(path: str):
    if "/" + path not in PAGES:
        return JSONResponse(status_code=404, content={"error": "Page not found."})
    return FileResponse(FRONTEND_DIR / "index.html", headers={"Cache-Control": "no-cache"})
