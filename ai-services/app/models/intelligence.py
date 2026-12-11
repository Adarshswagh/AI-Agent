from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any


class AIExecutionMetadata(BaseModel):
    provider_used: str
    model_used: str
    is_llm_generated: bool
    prompt_tokens: int = 0
    completion_tokens: int = 0
    total_tokens: int = 0
    duration_ms: int = 0
    fallback_reason: Optional[str] = None


class BaseIntelligenceRequest(BaseModel):
    website_id: str
    website_name: str
    website_url: str
    industry: Optional[str] = None
    provider_override: Optional[str] = None
    model_override: Optional[str] = None


# -----------------------------------------
# MODULE 2: BUSINESS UNDERSTANDING
# -----------------------------------------
class BusinessUnderstandingRequest(BaseIntelligenceRequest):
    business_name: Optional[str] = None
    country: Optional[str] = None
    description: Optional[str] = None
    sub_industry: Optional[str] = None
    business_type: Optional[str] = None
    selected_categories: List[str] = []
    products: List[Any] = []
    services: List[Any] = []
    headings: List[str] = []
    navigation: List[str] = []
    extracted_text: Optional[str] = None
    dynamic_fields: List[Dict[str, Any]] = []


class KPIItem(BaseModel):
    name: str
    target_focus: str
    why_it_matters: str


class BusinessContextResponse(BaseModel):
    industry_summary: str
    business_model: str
    target_audience: List[str] = []
    products_and_services: List[str] = []
    business_goals: List[str] = []
    industry_kpis: List[KPIItem] = []
    site_structure_summary: str
    configuration_signals: List[str] = []
    confidence_score: float = Field(ge=0.0, le=1.0)
    ai_meta: AIExecutionMetadata


# -----------------------------------------
# MODULE 3: BEHAVIOUR ANALYSIS
# -----------------------------------------
class BehaviourAnalysisRequest(BaseIntelligenceRequest):
    date_range: str = "30d"
    business_context_summary: Optional[str] = None
    overview: Dict[str, Any]
    top_pages: List[Dict[str, Any]] = []
    sources: List[Dict[str, Any]] = []
    devices: List[Dict[str, Any]] = []
    browsers: List[Dict[str, Any]] = []
    operating_systems: List[Dict[str, Any]] = []
    top_events: List[Dict[str, Any]] = []
    funnel: List[Dict[str, Any]] = []
    high_interest_candidates: List[Dict[str, Any]] = []


class BehaviourAnalysisResponse(BaseModel):
    summary: str
    high_interest_summary: str
    inferred_intent_note: str = "High-interest signals are behavioural inferences, not confirmed purchase intent."
    dropoff_patterns: List[Dict[str, Any]] = []
    segment_insights: List[Dict[str, Any]] = []
    interest_topics: List[str] = []
    ai_meta: AIExecutionMetadata


# -----------------------------------------
# MODULE 4: RECOMMENDATION ENGINE
# -----------------------------------------
class RecommendationRequest(BaseIntelligenceRequest):
    business_context: Dict[str, Any] = {}
    overview: Dict[str, Any]
    pages: List[Dict[str, Any]] = []
    sources: List[Dict[str, Any]] = []
    funnel: List[Dict[str, Any]] = []
    events: List[Dict[str, Any]] = []
    behaviour_summary: Optional[str] = None


class RecommendationItem(BaseModel):
    title: str
    description: str
    reason: str
    supporting_data: Dict[str, Any]
    expected_benefit: str
    priority: str = "MEDIUM"  # HIGH | MEDIUM | LOW
    suggested_action: str
    related_page: Optional[str] = None
    category: str = "CONVERSION"  # CONVERSION | CTA | CONTENT | LEAD_GEN | INDUSTRY | BEHAVIOUR


class RecommendationListResponse(BaseModel):
    recommendations: List[RecommendationItem]
    ai_meta: AIExecutionMetadata


# -----------------------------------------
# MODULE 5: DYNAMIC PERSONALIZATION
# -----------------------------------------
class PersonalizationSuggestionRequest(BaseIntelligenceRequest):
    business_context: Dict[str, Any] = {}
    overview: Dict[str, Any]
    devices: List[Dict[str, Any]] = []
    sources: List[Dict[str, Any]] = []
    top_pages: List[Dict[str, Any]] = []
    existing_rules: List[Dict[str, Any]] = []


class PersonalizationRuleSuggestion(BaseModel):
    name: str
    description: str
    target_segment: str
    conditions: Dict[str, Any]
    action_type: str
    action_payload: Dict[str, Any]
    related_page: Optional[str] = None
    reason: str
    supporting_data: Dict[str, Any]


class PersonalizationSuggestionResponse(BaseModel):
    rules: List[PersonalizationRuleSuggestion]
    ai_meta: AIExecutionMetadata


# -----------------------------------------
# MODULE 6: AI BUSINESS INSIGHTS
# -----------------------------------------
class BusinessInsightsRequest(BaseIntelligenceRequest):
    period_type: str = "WEEKLY"  # DAILY | WEEKLY | MONTHLY
    period_label: str
    current_metrics: Dict[str, Any]
    previous_metrics: Dict[str, Any] = {}
    top_pages: List[Dict[str, Any]] = []
    top_events: List[Dict[str, Any]] = []
    anomalies_detected: List[Dict[str, Any]] = []
    business_context: Dict[str, Any] = {}


class BusinessInsightResponse(BaseModel):
    insight_title: str
    summary: str
    opportunity_or_problem: str
    recommended_action: str
    action_plan: List[str] = []
    priority: str = "MEDIUM"
    confidence_level: float = Field(ge=0.0, le=1.0)
    ai_meta: AIExecutionMetadata


# -----------------------------------------
# PHASE 4: AI NOTIFICATION TEMPLATE GENERATOR
# -----------------------------------------
class NotificationTemplateRequest(BaseModel):
    business_name: str
    industry: Optional[str] = None
    business_description: Optional[str] = None
    channel: str  # EMAIL | SMS | WHATSAPP | PUSH
    purpose: str = "Lead Confirmation"
    customer_type: str = "Prospective Customer"
    tone: str = "Professional"
    language: str = "English"
    prompt: str
    provider_override: Optional[str] = None
    model_override: Optional[str] = None


class NotificationTemplateResponse(BaseModel):
    suggested_name: str
    subject: Optional[str] = None
    body: str
    variables_used: List[str] = []
    meta_template_note: Optional[str] = None
    ai_meta: AIExecutionMetadata


# -----------------------------------------
# ADVANCED ANALYTICS: ASK ANALYTICS COPILOT
# -----------------------------------------
class AnalyticsCopilotRequest(BaseModel):
    question: str
    analytics_snapshot: Dict[str, Any] = {}
    provider_override: Optional[str] = None
    model_override: Optional[str] = None


class AnalyticsCopilotResponse(BaseModel):
    answer: str
    highlights: List[str] = []
    suggested_actions: List[str] = []
    ai_meta: AIExecutionMetadata
