import json
import re
import logging
from typing import Dict, Any, List
from app.models.industry import WebsiteAnalysisRequest, IndustryDetectionResponse, SuggestedField
from app.services.providers import ai_provider_manager

logger = logging.getLogger("webpilot-ai-services.detector")

KNOWN_INDUSTRIES = [
    {"name": "E-commerce", "slug": "ecommerce", "keywords": ["shop", "store", "cart", "product", "checkout", "buy", "price", "sale", "apparel", "clothing", "retail"]},
    {"name": "Real Estate", "slug": "real-estate", "keywords": ["real estate", "property", "rent", "realtor", "apartment", "villa", "home for sale", "mortgage", "bedroom", "sqft"]},
    {"name": "Healthcare", "slug": "healthcare", "keywords": ["clinic", "hospital", "doctor", "health", "medical", "patient", "dental", "therapy", "surgery", "medicine"]},
    {"name": "Education", "slug": "education", "keywords": ["course", "learn", "academy", "school", "university", "tutor", "training", "degree", "curriculum", "student"]},
    {"name": "Finance & Accounting", "slug": "finance-accounting", "keywords": ["finance", "accounting", "cpa", "tax", "wealth", "investment", "loan", "bank", "audit", "bookkeeping"]},
    {"name": "SaaS & Software", "slug": "saas-software", "keywords": ["saas", "software", "api", "cloud", "developer", "platform", "dashboard", "github", "integration", "workflow"]},
    {"name": "Solar & Renewable Energy", "slug": "solar-renewable-energy", "keywords": ["solar", "renewable", "photovoltaic", "energy", "inverter", "clean energy", "rooftop", "battery storage"]},
    {"name": "Hospitality & Restaurant", "slug": "hospitality-restaurant", "keywords": ["restaurant", "food", "cafe", "menu", "dining", "chef", "bar", "catering", "bistro", "bakery"]},
    {"name": "Travel & Tourism", "slug": "travel-tourism", "keywords": ["travel", "tour", "tourism", "hotel", "resort", "vacation", "trip", "destination", "airline", "booking"]},
    {"name": "Professional Services", "slug": "professional-services", "keywords": ["consulting", "law", "attorney", "legal", "marketing", "agency", "advisory", "design studio", "engineering"]},
    {"name": "Manufacturing", "slug": "manufacturing", "keywords": ["manufacturing", "industrial", "factory", "machining", "assembly", "oem", "supply chain", "fabrication"]},
]


class IndustryDetectorService:
    def _deterministic_fallback(self, request: WebsiteAnalysisRequest) -> IndustryDetectionResponse:
        """Deterministic keyword-based fallback if LLM inference is offline or uninstalled."""
        text_corpus = " ".join([
            request.title or "",
            request.meta_description or "",
            " ".join(request.headings),
            " ".join(request.navigation),
            (request.extracted_text or "")[:1500],
        ]).lower()

        scores: Dict[str, int] = {}
        for ind in KNOWN_INDUSTRIES:
            count = sum(len(re.findall(r"\b" + re.escape(kw) + r"\b", text_corpus)) for kw in ind["keywords"])
            scores[ind["name"]] = count

        best_industry_name = max(scores, key=scores.get)
        match_count = scores[best_industry_name]

        if match_count == 0:
            best_industry_name = "Other"
            slug = "other"
            confidence = 0.50
        else:
            match = next(i for i in KNOWN_INDUSTRIES if i["name"] == best_industry_name)
            slug = match["slug"]
            confidence = min(0.92, 0.60 + (match_count * 0.05))

        # Dynamic fields template based on selected industry
        dynamic_fields = self._get_default_fields_for_slug(slug)

        return IndustryDetectionResponse(
            industry=best_industry_name,
            industry_slug=slug,
            sub_industry=f"General {best_industry_name}",
            business_type="B2B / B2C Online Presence",
            business_description=f"Identified as {best_industry_name} based on website content and navigational structure.",
            detected_categories=request.navigation[:5] or [best_industry_name],
            products=[h for h in request.headings if "product" in h.lower()][:3],
            services=[h for h in request.headings if "service" in h.lower() or "solution" in h.lower()][:3],
            important_website_pages=[p for p in request.navigation if any(x in p.lower() for x in ["about", "service", "pricing", "contact"])][:4],
            suggested_dynamic_fields=dynamic_fields,
            confidence_score=round(confidence, 2),
            supporting_evidence=f"Matched {match_count} domain-specific key terms across page titles, meta descriptions, and section headers.",
            provider_used="deterministic-rule-based-fallback",
        )

    def _get_default_fields_for_slug(self, slug: str) -> List[SuggestedField]:
        if slug == "ecommerce":
            return [
                SuggestedField(key="product_name", label="Product Name", type="text", required=True),
                SuggestedField(key="price", label="Price", type="currency", required=True),
                SuggestedField(key="sku", label="SKU / Item Code", type="text", required=False),
                SuggestedField(key="stock_status", label="Stock Status", type="select", required=True, options=[{"label": "In Stock", "value": "in_stock"}, {"label": "Out of Stock", "value": "out_of_stock"}]),
            ]
        elif slug == "real-estate":
            return [
                SuggestedField(key="property_type", label="Property Type", type="select", required=True, options=[{"label": "Apartment", "value": "apartment"}, {"label": "Villa", "value": "villa"}, {"label": "Commercial", "value": "commercial"}]),
                SuggestedField(key="price", label="Listing Price", type="currency", required=True),
                SuggestedField(key="location", label="Location", type="text", required=True),
                SuggestedField(key="carpet_area", label="Area (sqft)", type="number", required=False),
            ]
        elif slug == "healthcare":
            return [
                SuggestedField(key="service_name", label="Medical Service", type="text", required=True),
                SuggestedField(key="specialization", label="Specialization", type="text", required=True),
                SuggestedField(key="doctor_name", label="Doctor Name", type="text", required=False),
                SuggestedField(key="consultation_type", label="Consultation Type", type="select", required=True, options=[{"label": "In-Person", "value": "in_person"}, {"label": "Telehealth", "value": "telehealth"}]),
            ]
        elif slug == "saas-software":
            return [
                SuggestedField(key="product_name", label="Software Name", type="text", required=True),
                SuggestedField(key="pricing_model", label="Pricing Model", type="select", required=True, options=[{"label": "Subscription", "value": "subscription"}, {"label": "Freemium", "value": "freemium"}, {"label": "Enterprise", "value": "enterprise"}]),
                SuggestedField(key="free_trial_available", label="Free Trial Available", type="boolean", required=False),
            ]
        else:
            return [
                SuggestedField(key="service_offering", label="Core Offering", type="text", required=True),
                SuggestedField(key="target_market", label="Target Market", type="text", required=False),
            ]

    async def detect_industry(self, request: WebsiteAnalysisRequest) -> IndustryDetectionResponse:
        """Analyze website content via configured AI provider (OpenAI / Ollama), falling back explicitly if unavailable."""
        prompt = f"""You are a professional business classification engine. Analyze the following website information:
Website URL: {request.url}
Title: {request.title or 'N/A'}
Meta Description: {request.meta_description or 'N/A'}
Key Headings: {', '.join(request.headings[:15])}
Navigation Items: {', '.join(request.navigation[:15])}
Content Snippet: {(request.extracted_text or '')[:1500]}

Prefer categorizing this business into one of these primary industries if appropriate, OR specify a more accurate custom industry if none of these fit:
1. E-commerce
2. Real Estate
3. Healthcare
4. Education
5. Finance & Accounting
6. SaaS & Software
7. Solar & Renewable Energy
8. Hospitality & Restaurant
9. Travel & Tourism
10. Professional Services
11. Manufacturing
12. Other

Respond ONLY with valid JSON in this exact structure without markdown backticks:
{{
  "industry": "Selected or Custom Industry Name",
  "industry_slug": "kebab-case-slug",
  "sub_industry": "Specific Sub-industry",
  "business_type": "Brief business type",
  "business_description": "2-3 sentences explaining what this business does",
  "detected_categories": ["Category 1", "Category 2"],
  "products": ["Product or Service 1"],
  "services": ["Service 1"],
  "important_website_pages": ["Page 1"],
  "suggested_dynamic_fields": [
    {{"key": "snake_case_key", "label": "Human Label", "type": "text|number|currency|select|boolean|url", "required": true}}
  ],
  "confidence_score": 0.95,
  "supporting_evidence": "Clear explanation of why this industry was selected"
}}
"""
        llm_result = await ai_provider_manager.generate_analysis(
            prompt=prompt,
            system_prompt="You extract structured business intelligence JSON strictly adhering to the requested schema.",
        )

        if llm_result.get("success") and llm_result.get("response"):
            try:
                cleaned_json = re.sub(r"^```json\s*|\s*```$", "", llm_result["response"].strip(), flags=re.MULTILINE)
                parsed = json.loads(cleaned_json)
                raw_slug = str(parsed.get("industry_slug") or "other").strip().lower()
                slug = re.sub(r"[^a-z0-9-]+", "-", raw_slug).strip("-") or "other"

                raw_fields = parsed.get("suggested_dynamic_fields") or []
                validated_fields: List[SuggestedField] = []
                for f in raw_fields:
                    if isinstance(f, dict) and f.get("key") and f.get("label"):
                        validated_fields.append(SuggestedField(**f))

                fields = validated_fields if validated_fields else self._get_default_fields_for_slug(slug)

                return IndustryDetectionResponse(
                    industry=parsed.get("industry", "Other"),
                    industry_slug=slug,
                    sub_industry=parsed.get("sub_industry"),
                    business_type=parsed.get("business_type", "Standard Business"),
                    business_description=parsed.get("business_description", ""),
                    detected_categories=parsed.get("detected_categories", []),
                    products=parsed.get("products", []),
                    services=parsed.get("services", []),
                    important_website_pages=parsed.get("important_website_pages", []),
                    suggested_dynamic_fields=fields,
                    confidence_score=min(1.0, max(0.0, float(parsed.get("confidence_score", 0.9)))),
                    supporting_evidence=parsed.get("supporting_evidence", "Analyzed via AI provider."),
                    provider_used=llm_result.get("provider", "ai-provider"),
                )
            except Exception as err:
                logger.warning(f"Failed to parse AI JSON response: {err}. Falling back to deterministic classifier.")

        # Explicit deterministic fallback (never disguised as LLM output)
        return self._deterministic_fallback(request)


detector_service = IndustryDetectorService()

