from fastapi import APIRouter
from datetime import datetime, timezone
from app.core.config import get_settings

router = APIRouter(tags=["Health"])


@router.get("/health")
def health_check():
    """Service health check endpoint."""
    settings = get_settings()
    return {
        "status": "ok",
        "service": "webpilot-ai-services",
        "version": settings.VERSION,
        "environment": settings.ENVIRONMENT,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "backend_url": settings.BACKEND_API_URL,
    }
