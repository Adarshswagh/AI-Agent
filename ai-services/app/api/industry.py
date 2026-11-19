from fastapi import APIRouter
from app.models.industry import WebsiteAnalysisRequest, IndustryDetectionResponse
from app.services.detector import detector_service

router = APIRouter(prefix="/ai", tags=["Industry Detection"])


@router.post("/detect-industry", response_model=IndustryDetectionResponse)
async def detect_industry(request: WebsiteAnalysisRequest):
    """Analyze website contents and return structured industry categorization and dynamic fields."""
    return await detector_service.detect_industry(request)

