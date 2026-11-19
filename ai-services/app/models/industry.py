from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any


class WebsiteAnalysisRequest(BaseModel):
    url: str
    title: Optional[str] = None
    meta_description: Optional[str] = None
    headings: List[str] = []
    navigation: List[str] = []
    extracted_text: Optional[str] = None
    contact_info: Dict[str, Any] = {}


class SuggestedField(BaseModel):
    key: str
    label: str
    type: str = "text"
    required: bool = False
    options: Optional[List[Dict[str, str]]] = None


class IndustryDetectionResponse(BaseModel):
    industry: str
    industry_slug: str
    sub_industry: Optional[str] = None
    business_type: str
    business_description: str
    detected_categories: List[str] = []
    products: List[str] = []
    services: List[str] = []
    important_website_pages: List[str] = []
    suggested_dynamic_fields: List[SuggestedField] = []
    confidence_score: float = Field(ge=0.0, le=1.0)
    supporting_evidence: str
    provider_used: str = "ollama-local"

