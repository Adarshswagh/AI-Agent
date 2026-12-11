from fastapi import APIRouter
from app.services.providers import ai_provider_manager
from app.services.intelligence import intelligence_service
from app.models.intelligence import (
    BusinessUnderstandingRequest,
    BusinessContextResponse,
    BehaviourAnalysisRequest,
    BehaviourAnalysisResponse,
    RecommendationRequest,
    RecommendationListResponse,
    PersonalizationSuggestionRequest,
    PersonalizationSuggestionResponse,
    BusinessInsightsRequest,
    BusinessInsightResponse,
    NotificationTemplateRequest,
    NotificationTemplateResponse,
    AnalyticsCopilotRequest,
    AnalyticsCopilotResponse,
)

router = APIRouter(prefix="/ai/intelligence", tags=["AI Intelligence Engine"])


@router.get("/providers/status")
async def get_provider_status():
    """Check runtime availability of OpenAI and Ollama providers."""
    return await ai_provider_manager.get_provider_status()


@router.post("/business-context", response_model=BusinessContextResponse)
async def analyze_business_context(request: BusinessUnderstandingRequest):
    """Module 2: Generate structured Business Context & Industry KPIs."""
    return await intelligence_service.analyze_business_context(request)


@router.post("/behaviour-analysis", response_model=BehaviourAnalysisResponse)
async def analyze_behaviour(request: BehaviourAnalysisRequest):
    """Module 3: Analyze Phase 2 visitor behaviour and identify inferred high-interest patterns."""
    return await intelligence_service.analyze_behaviour(request)


@router.post("/recommendations", response_model=RecommendationListResponse)
async def generate_recommendations(request: RecommendationRequest):
    """Module 4: Generate data-supported CRO, CTA, Content & Lead Gen recommendations."""
    return await intelligence_service.generate_recommendations(request)


@router.post("/personalization-suggestions", response_model=PersonalizationSuggestionResponse)
async def suggest_personalization(request: PersonalizationSuggestionRequest):
    """Module 5: Suggest owner-reviewable personalization rules grounded in traffic telemetry."""
    return await intelligence_service.suggest_personalization_rules(request)


@router.post("/business-insights", response_model=BusinessInsightResponse)
async def generate_business_insights(request: BusinessInsightsRequest):
    """Module 6: Generate periodic Daily/Weekly/Monthly AI Business Insights & Action Plans."""
    return await intelligence_service.generate_business_insights(request)


@router.post("/notification-template", response_model=NotificationTemplateResponse)
async def generate_notification_template(request: NotificationTemplateRequest):
    """Phase 4: Generate multi-channel notification templates using Phase 3 AI engine."""
    return await intelligence_service.generate_notification_template(request)


@router.post("/analytics-copilot", response_model=AnalyticsCopilotResponse)
async def analytics_copilot(request: AnalyticsCopilotRequest):
    """Advanced Analytics: Natural-language Q&A grounded in real telemetry snapshot."""
    return await intelligence_service.ask_analytics_copilot(request)
