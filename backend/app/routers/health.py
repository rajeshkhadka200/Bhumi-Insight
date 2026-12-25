from fastapi import APIRouter

from app.config import APP_VERSION

router = APIRouter()


@router.get("/health")
def health():
    """Simple check that the API is running."""
    return {"status": "ok", "version": APP_VERSION}
