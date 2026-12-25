"""
BHUMI-insights API.

Run:  uvicorn app.main:app --reload --port 8000
Docs: http://localhost:8000/docs
"""

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import ALLOWED_ORIGINS, APP_NAME, APP_VERSION
from app.routers import analysis, health, images

logging.basicConfig(level=logging.INFO, format="%(levelname)s  %(name)s  %(message)s")

app = FastAPI(title=APP_NAME, version=APP_VERSION)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.exception_handler(RequestValidationError)
async def readable_validation_error(request: Request, exc: RequestValidationError):
    """Return one plain sentence instead of Pydantic's error list."""
    message = "The selected land is not valid."
    for error in exc.errors():
        text = str(error.get("msg", ""))
        if text:
            message = text.removeprefix("Value error, ")
            break
    return JSONResponse(status_code=422, content={"detail": message})


app.include_router(health.router, prefix="/api", tags=["health"])
app.include_router(analysis.router, prefix="/api", tags=["analysis"])
app.include_router(images.router, prefix="/api", tags=["images"])
