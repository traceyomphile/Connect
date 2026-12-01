from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .api.router import router
from .api.routes.websocket import router as websocket_router
from .config import settings
from .container import build_services
from.errors import AppError
from .persistence.migrations import initialise_database

@asynccontextmanager
async def lifespan(_: FastAPI):
    initialise_database()
    settings.media_directory.mkdir(parents=True, exist_ok=True)

    if settings.secret_key == "change-me-in-production":
        print("WARNING: Set WESHUO_SECRET_KEY before deploying.")
    
    app.state.services = build_services()
    yield

def create_app() -> FastAPI:
    app = FastAPI(
        title=settings.app_name, 
        version="1.0.0", 
        lifespan=lifespan
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.allowed_origins),
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
        max_age=600,
    )

    @app.exception_handler(AppError)
    async def handle_application_error(request: Request, error: AppError):
        headers = (
            {"WWW-Authenticate": "Bearer"}
            if error.status_code == 401
            else None
        )

        return JSONResponse(
            status_code=error.status_code,
            content={"detail": error.detail},
            headers=headers,
        )

    app.include_router(router)
    app.include_router(websocket_router)

    return app

app = create_app()
