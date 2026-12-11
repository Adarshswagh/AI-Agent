import json
import re
import time
import logging
from typing import Dict, Any, Optional, Tuple
from app.services.providers import ai_provider_manager
from app.models.intelligence import (
    AIExecutionMetadata,
    BusinessUnderstandingRequest,
    BusinessContextResponse,
    KPIItem,
    BehaviourAnalysisRequest,
    BehaviourAnalysisResponse,
    RecommendationRequest,
    RecommendationItem,
    RecommendationListResponse,
    PersonalizationSuggestionRequest,
    PersonalizationRuleSuggestion,
    PersonalizationSuggestionResponse,
    BusinessInsightsRequest,
    BusinessInsightResponse,
    NotificationTemplateRequest,
    NotificationTemplateResponse,
    AnalyticsCopilotRequest,
    AnalyticsCopilotResponse,
)

logger = logging.getLogger("webpilot-ai-services.intelligence")


class IntelligenceService:
    """Centralized AI Intelligence service orchestrating OpenAI, Ollama, and honest deterministic fallbacks."""

    async def _call_llm_json(
        self,
        prompt: str,
        system_prompt: str,
        provider_override: Optional[str] = None,
        model_override: Optional[str] = None,
    ) -> Tuple[Optional[Dict[str, Any]], AIExecutionMetadata]:
        started = time.perf_counter()
        res = await ai_provider_manager.generate_analysis(
            prompt=prompt,
            system_prompt=system_prompt,
            provider_override=provider_override,
            model_override=model_override,
        )
        elapsed_ms = int((time.perf_counter() - started) * 1000)

        if res.get("success") and res.get("response"):
            try:
                raw = res["response"].strip()
                cleaned = re.sub(r"^```json\s*|\s*```$", "", raw, flags=re.MULTILINE)
                parsed = json.loads(cleaned)
                meta = AIExecutionMetadata(
                    provider_used=res.get("provider", "ai-provider"),
                    model_used=res.get("model", model_override or "default"),
                    is_llm_generated=True,
                    prompt_tokens=int(res.get("prompt_tokens", 0)),
                    completion_tokens=int(res.get("completion_tokens", 0)),
                    total_tokens=int(res.get("total_tokens", 0)),
                    duration_ms=int(res.get("duration_ms", elapsed_ms)),
                )
                return parsed, meta
            except Exception as err:
                reason = f"Malformed JSON from LLM: {err}"
                logger.warning(reason)
        else:
            reason = res.get("error") or "No LLM provider configured or available"

        return None, AIExecutionMetadata(
            provider_used="deterministic-fallback",
            model_used="rule-based-engine",
            is_llm_generated=False,
            prompt_tokens=0,
            completion_tokens=0,
            total_tokens=0,
            duration_ms=int(res.get("duration_ms", elapsed_ms)),
            fallback_reason=reason,
        )

    # -------------------------------------------------------------
    # MODULE 2: BUSINESS UNDERSTANDING
    # -------------------------------------------------------------
    async def analyze_business_context(self, req: BusinessUnderstandingRequest) -> BusinessContextResponse:
        system_prompt = (
            "You are a senior SaaS Business Intelligence Strategist. "
            "Synthesize website crawl data, configured industry metadata, and dynamic custom attributes "
            "into an accurate structured JSON Business Context. Never invent offerings absent from the data."
        )
        prompt = f"""Analyze this business and return STRICT JSON:
Website: {req.website_name} ({req.website_url})
Business Name: {req.business_name or req.website_name}
Country: {req.country or 'Global'}
Industry: {req.industry or 'Other'} | Sub-industry: {req.sub_industry or 'General'}
Business Type: {req.business_type or 'Online Business'}
Description: {req.description or 'N/A'}
Categories: {json.dumps(req.selected_categories)}
Products: {json.dumps(req.products[:15])}
Services: {json.dumps(req.services[:15])}
Navigation: {json.dumps(req.navigation[:15])}
Key Headings: {json.dumps(req.headings[:15])}
Dynamic Configured Fields & Values: {json.dumps(req.dynamic_fields[:20])}
Text Snippet: {(req.extracted_text or '')[:1200]}

Return JSON matching:
{{
  "industry_summary": "2-3 sentence summary of how this specific business operates",
  "business_model": "e.g. B2C E-commerce Store / B2B SaaS / Real Estate Lead Gen / Healthcare Clinic",
  "target_audience": ["Audience segment 1", "Audience segment 2"],
  "products_and_services": ["Specific product/service 1", "..."],
  "business_goals": ["Measurable goal 1", "Measurable goal 2", "Measurable goal 3"],
  "industry_kpis": [
    {{"name": "KPI Name", "target_focus": "What metric to track", "why_it_matters": "Reason tied to this industry"}}
  ],
  "site_structure_summary": "Summary of navigation/funnel pages",
  "configuration_signals": ["Notable configured business attribute 1"],
  "confidence_score": 0.9
}}"""

        parsed, meta = await self._call_llm_json(
            prompt, system_prompt, req.provider_override, req.model_override
        )

        if parsed:
            try:
                kpis = [KPIItem(**k) for k in (parsed.get("industry_kpis") or []) if isinstance(k, dict) and k.get("name")]
                return BusinessContextResponse(
                    industry_summary=str(parsed.get("industry_summary") or f"{req.website_name} operates in {req.industry or 'General'}."),
                    business_model=str(parsed.get("business_model") or req.business_type or "Digital Business"),
                    target_audience=[str(x) for x in (parsed.get("target_audience") or [])],
                    products_and_services=[str(x) for x in (parsed.get("products_and_services") or [])],
                    business_goals=[str(x) for x in (parsed.get("business_goals") or [])],
                    industry_kpis=kpis,
                    site_structure_summary=str(parsed.get("site_structure_summary") or ""),
                    configuration_signals=[str(x) for x in (parsed.get("configuration_signals") or [])],
                    confidence_score=min(1.0, max(0.0, float(parsed.get("confidence_score", 0.85)))),
                    ai_meta=meta,
                )
            except Exception as err:
                logger.warning(f"BusinessContext validation failed, using fallback: {err}")

        # Honest data-grounded fallback using real scanned/configured fields
        ind = req.industry or "General Business"
        offerings = [str(x) for x in (req.products + req.services + req.selected_categories)][:8]
        config_signals = [
            f"{f.get('label', f.get('key'))}: {f.get('value')}"
            for f in req.dynamic_fields
            if f.get("value") not in (None, "", [])
        ][:8]

        kpis = [
            KPIItem(name="Visitor-to-Goal Conversion Rate", target_focus="Conversions / Total Sessions", why_it_matters=f"Measures how effectively {ind} visitors complete key business actions."),
            KPIItem(name="Landing Page Bounce Rate", target_focus="Single-page sessions %", why_it_matters="Shows whether incoming traffic matches page messaging and value proposition."),
            KPIItem(name="Returning Visitor Rate", target_focus="Returning vs New Visitors", why_it_matters="Indicates ongoing trust and repeat consideration."),
        ]

        return BusinessContextResponse(
            industry_summary=req.description or f"{req.business_name or req.website_name} operates in {ind} ({req.sub_industry or 'General'}) targeting online visitors via {req.website_url}.",
            business_model=req.business_type or f"{ind} Digital Presence",
            target_audience=[f"Prospective {ind} customers", "Returning evaluators & direct search visitors"],
            products_and_services=offerings or [f"{ind} Core Offerings"],
            business_goals=[
                f"Increase qualified engagement for {ind} offerings",
                "Reduce drop-offs on primary landing and conversion paths",
                "Convert returning visitors into measurable leads or transactions",
            ],
            industry_kpis=kpis,
            site_structure_summary=f"Discovered navigation routes: {', '.join(req.navigation[:8])}" if req.navigation else "Primary web landing structure configured.",
            configuration_signals=config_signals or ["Core website profile configured"],
            confidence_score=0.72,
            ai_meta=meta,
        )

    # -------------------------------------------------------------
    # MODULE 3: BEHAVIOUR ANALYSIS
    # -------------------------------------------------------------
    async def analyze_behaviour(self, req: BehaviourAnalysisRequest) -> BehaviourAnalysisResponse:
        system_prompt = (
            "You are a behavioural web analytics specialist. "
            "Interpret ONLY the real Phase 2 telemetry provided. Treat high-interest visitors strictly as inferred engagement signals, never confirmed buyer intent."
        )
        prompt = f"""Analyze visitor behaviour over the last {req.date_range} for {req.website_name} ({req.industry or 'General'}):
Business Context: {req.business_context_summary or 'N/A'}
Overview Metrics: {json.dumps(req.overview)}
Top Pages: {json.dumps(req.top_pages[:10])}
Traffic Sources: {json.dumps(req.sources[:8])}
Devices: {json.dumps(req.devices)}
Browsers: {json.dumps(req.browsers[:6])}
Top Events: {json.dumps(req.top_events[:10])}
Funnel: {json.dumps(req.funnel)}
Rule-Based High-Interest Candidates (Inferred): {json.dumps(req.high_interest_candidates[:8])}

Return STRICT JSON:
{{
  "summary": "Executive summary grounded in the actual numbers above",
  "high_interest_summary": "Analysis of repeat/engaged visitors (carefully framing as inferred interest)",
  "dropoff_patterns": [
    {{"page": "/path", "issue": "Observed bounce/exit pattern", "metric": "e.g. 68% bounce rate"}}
  ],
  "segment_insights": [
    {{"segment": "Mobile vs Desktop / New vs Returning / Source", "observation": "Metric-backed finding"}}
  ],
  "interest_topics": ["Inferred topic or page area 1", "Inferred topic 2"]
}}"""

        parsed, meta = await self._call_llm_json(
            prompt, system_prompt, req.provider_override, req.model_override
        )
        if parsed:
            try:
                return BehaviourAnalysisResponse(
                    summary=str(parsed.get("summary") or ""),
                    high_interest_summary=str(parsed.get("high_interest_summary") or ""),
                    dropoff_patterns=list(parsed.get("dropoff_patterns") or []),
                    segment_insights=list(parsed.get("segment_insights") or []),
                    interest_topics=[str(x) for x in (parsed.get("interest_topics") or [])],
                    ai_meta=meta,
                )
            except Exception as err:
                logger.warning(f"BehaviourAnalysis validation failed: {err}")

        ov = req.overview
        sessions = ov.get("totalSessions", 0)
        bounce = ov.get("bounceRate", 0)
        avg_dur = ov.get("avgSessionDuration", 0)
        high_bounces = [
            {"page": p.get("path"), "issue": f"High bounce/exit friction ({p.get('bounceRate', 0)}% bounce, {p.get('exits', 0)} exits)", "metric": f"{p.get('views', 0)} views"}
            for p in req.top_pages
            if p.get("bounceRate", 0) >= 60 or p.get("exits", 0) > 0
        ][:4]
        top_dev = max(req.devices, key=lambda d: d.get("count", 0)) if req.devices else {"name": "Desktop", "percentage": 0}
        top_src = req.sources[0] if req.sources else {"name": "Direct", "sessions": 0}

        return BehaviourAnalysisResponse(
            summary=f"Across {sessions} recorded sessions ({ov.get('uniqueVisitors', 0)} unique visitors), bounce rate is {bounce}% with average session duration of {avg_dur}s and {ov.get('pagesPerSession', 0)} pages/session.",
            high_interest_summary=f"Identified {len(req.high_interest_candidates)} visitors showing higher repeat-session or multi-page engagement (inferred interest based on session depth and dwell time, not confirmed purchase intent).",
            dropoff_patterns=high_bounces or [{"page": req.top_pages[0].get("path", "/") if req.top_pages else "/", "issue": "Monitor exit rate on primary entry route", "metric": f"{bounce}% overall bounce"}],
            segment_insights=[
                {"segment": f"Primary Device ({top_dev.get('name')})", "observation": f"Accounts for {top_dev.get('percentage', 0)}% of observed sessions."},
                {"segment": f"Top Acquisition ({top_src.get('name')})", "observation": f"Drove {top_src.get('sessions', 0)} sessions with {top_src.get('bounceRate', 0)}% bounce rate."},
                {"segment": "New vs Returning", "observation": f"{ov.get('newVisitors', 0)} new visitors vs {ov.get('returningVisitors', 0)} returning visitors."},
            ],
            interest_topics=[str(p.get("path")) for p in req.top_pages[:5] if p.get("path")],
            ai_meta=meta,
        )

    # -------------------------------------------------------------
    # MODULE 4: RECOMMENDATION ENGINE
    # -------------------------------------------------------------
    async def generate_recommendations(self, req: RecommendationRequest) -> RecommendationListResponse:
        system_prompt = (
            "You are a Conversion Rate Optimization & Growth Advisor. "
            "Every recommendation MUST reference concrete pages and real analytics metrics provided in the input."
        )
        prompt = f"""Generate 3 to 6 actionable, data-backed recommendations for {req.website_name} ({req.industry or 'General'}):
Business Context: {json.dumps(req.business_context)}
Overview: {json.dumps(req.overview)}
Pages (views, bounceRate, avgDuration, entries, exits): {json.dumps(req.pages[:12])}
Sources: {json.dumps(req.sources[:8])}
Funnel: {json.dumps(req.funnel)}
Events: {json.dumps(req.events[:10])}
Behaviour Summary: {req.behaviour_summary or 'N/A'}

Return STRICT JSON:
{{
  "recommendations": [
    {{
      "title": "Specific action-oriented title",
      "description": "What to improve based on actual metrics",
      "reason": "Exact telemetry reason (e.g. page X has 75% bounce rate)",
      "supporting_data": {{"metric": "value"}},
      "expected_benefit": "Concrete outcome for this industry",
      "priority": "HIGH | MEDIUM | LOW",
      "suggested_action": "Clear step-by-step action for the site owner",
      "related_page": "/exact-path or Business Area",
      "category": "CONVERSION | CTA | CONTENT | LEAD_GEN | INDUSTRY | BEHAVIOUR"
    }}
  ]
}}"""

        parsed, meta = await self._call_llm_json(
            prompt, system_prompt, req.provider_override, req.model_override
        )
        if parsed and isinstance(parsed.get("recommendations"), list) and len(parsed["recommendations"]) > 0:
            items = []
            for raw in parsed["recommendations"][:8]:
                try:
                    items.append(RecommendationItem(
                        title=str(raw.get("title", "Optimize Page Performance")),
                        description=str(raw.get("description", "")),
                        reason=str(raw.get("reason", "")),
                        supporting_data=raw.get("supporting_data") if isinstance(raw.get("supporting_data"), dict) else {},
                        expected_benefit=str(raw.get("expected_benefit", "")),
                        priority=str(raw.get("priority", "MEDIUM")).upper() if str(raw.get("priority", "MEDIUM")).upper() in ("HIGH", "MEDIUM", "LOW") else "MEDIUM",
                        suggested_action=str(raw.get("suggested_action", "")),
                        related_page=str(raw.get("related_page")) if raw.get("related_page") else None,
                        category=str(raw.get("category", "CONVERSION")).upper(),
                    ))
                except Exception:
                    continue
            if items:
                return RecommendationListResponse(recommendations=items, ai_meta=meta)

        # Deterministic data-driven recommendation builder
        recs = []
        underperforming = sorted(
            [p for p in req.pages if p.get("views", 0) > 0 and (p.get("bounceRate", 0) >= 50 or p.get("avgDuration", 0) < 15)],
            key=lambda x: x.get("views", 0),
            reverse=True,
        )
        if underperforming:
            p = underperforming[0]
            recs.append(RecommendationItem(
                title=f"Reduce Friction & Improve Above-the-Fold CTA on {p.get('path')}",
                description=f"Page {p.get('path')} received {p.get('views')} views but shows a {p.get('bounceRate')}% bounce rate and {p.get('avgDuration')}s average duration.",
                reason=f"High entry bounce ({p.get('bounceRate')}%) indicates visitors are not immediately seeing the next action.",
                supporting_data={"path": p.get("path"), "views": p.get("views"), "bounceRate": f"{p.get('bounceRate')}%", "avgDuration": f"{p.get('avgDuration')}s"},
                expected_benefit="Keep landing visitors engaged past the first page and lift multi-page exploration.",
                priority="HIGH",
                suggested_action=f"Add a clear primary CTA and value summary above the fold on {p.get('path')} tailored to {req.industry or 'your business'}.",
                related_page=p.get("path"),
                category="CTA",
            ))

        high_performing = sorted([p for p in req.pages if p.get("views", 0) > 0], key=lambda x: x.get("views", 0), reverse=True)
        if high_performing:
            top_p = high_performing[0]
            recs.append(RecommendationItem(
                title=f"Capitalize on High-Traffic Route {top_p.get('path')} for Lead Capture",
                description=f"{top_p.get('path')} is your highest-volume route with {top_p.get('views')} views across {top_p.get('uniqueVisitors', 1)} visitors.",
                reason="Concentrating lead/conversion prompts on the highest-traffic route maximizes return per visit.",
                supporting_data={"path": top_p.get("path"), "views": top_p.get("views"), "uniqueVisitors": top_p.get("uniqueVisitors", 1)},
                expected_benefit=f"Direct more existing {req.industry or 'website'} traffic into tracked conversion events.",
                priority="MEDIUM",
                suggested_action=f"Embed a contextual enquiry/conversion trigger and instrument WebPilot.track() on {top_p.get('path')}.",
                related_page=top_p.get("path"),
                category="LEAD_GEN",
            ))

        if len(req.funnel) >= 4 and req.funnel[0].get("count", 0) > 0 and req.funnel[-1].get("count", 0) == 0:
            recs.append(RecommendationItem(
                title="Configure & Instrument Goal Conversion Events Across Key Actions",
                description=f"Your site recorded {req.funnel[0].get('count')} page views, but 0 final conversion events were captured in the funnel.",
                reason="Without conversion tracking on forms/checkout/enquiries, funnel drop-off cannot be attributed.",
                supporting_data={"pageViews": req.funnel[0].get("count"), "conversions": 0},
                expected_benefit="Unlock true conversion-rate measurement and high-intent attribution.",
                priority="HIGH",
                suggested_action="Add a conversion goal in Analytics -> Funnels & Goals and trigger WebPilot.track('form_submit' or 'purchase') on completion.",
                related_page="/analytics",
                category="CONVERSION",
            ))

        if not recs:
            recs.append(RecommendationItem(
                title="Strengthen Content & Engagement Hooks on Primary Entry Page",
                description=f"Overall site recorded {req.overview.get('totalSessions', 0)} sessions with {req.overview.get('bounceRate', 0)}% bounce rate.",
                reason="Early visitor sessions benefit from clear next-step navigation and industry-relevant social proof.",
                supporting_data={"sessions": req.overview.get("totalSessions", 0), "bounceRate": f"{req.overview.get('bounceRate', 0)}%"},
                expected_benefit="Improve pages-per-session and repeat visitor retention.",
                priority="MEDIUM",
                suggested_action="Highlight core offerings and internal links prominently on the landing page.",
                related_page="/",
                category="CONTENT",
            ))

        return RecommendationListResponse(recommendations=recs, ai_meta=meta)

    # -------------------------------------------------------------
    # MODULE 5: DYNAMIC PERSONALIZATION
    # -------------------------------------------------------------
    async def suggest_personalization_rules(self, req: PersonalizationSuggestionRequest) -> PersonalizationSuggestionResponse:
        system_prompt = (
            "You design privacy-first, non-intrusive website personalization rules. "
            "Rules must NEVER target PII and always require explicit business owner approval before going live."
        )
        prompt = f"""Suggest 2 to 4 personalization rules for {req.website_name} ({req.industry or 'General'}) based on actual traffic metrics:
Business Context: {json.dumps(req.business_context)}
Overview: {json.dumps(req.overview)}
Devices: {json.dumps(req.devices)}
Sources: {json.dumps(req.sources[:6])}
Top Pages: {json.dumps(req.top_pages[:6])}
Existing Rules (avoid duplicates): {json.dumps([r.get('name') for r in req.existing_rules])}

Return STRICT JSON:
{{
  "rules": [
    {{
      "name": "Rule Name",
      "description": "What visitor segment receives this experience",
      "target_segment": "NEW_VISITOR | RETURNING_VISITOR | MOBILE | DESKTOP | HIGH_INTENT | REFERRAL",
      "conditions": {{"segment": "returning_visitor", "min_sessions": 2}},
      "action_type": "CTA_OVERRIDE | BANNER_MESSAGE | CONTENT_RECOMMENDATION | HERO_SUBTITLE",
      "action_payload": {{"headline": "...", "cta_text": "...", "cta_url": "/..."}},
      "related_page": "/path",
      "reason": "Telemetry evidence supporting this rule",
      "supporting_data": {{"metric": "value"}}
    }}
  ]
}}"""

        parsed, meta = await self._call_llm_json(
            prompt, system_prompt, req.provider_override, req.model_override
        )
        if parsed and isinstance(parsed.get("rules"), list) and len(parsed["rules"]) > 0:
            out = []
            for raw in parsed["rules"][:5]:
                try:
                    out.append(PersonalizationRuleSuggestion(
                        name=str(raw.get("name", "Suggested Rule")),
                        description=str(raw.get("description", "")),
                        target_segment=str(raw.get("target_segment", "NEW_VISITOR")).upper(),
                        conditions=raw.get("conditions") if isinstance(raw.get("conditions"), dict) else {},
                        action_type=str(raw.get("action_type", "CTA_OVERRIDE")).upper(),
                        action_payload=raw.get("action_payload") if isinstance(raw.get("action_payload"), dict) else {},
                        related_page=str(raw.get("related_page")) if raw.get("related_page") else "/",
                        reason=str(raw.get("reason", "")),
                        supporting_data=raw.get("supporting_data") if isinstance(raw.get("supporting_data"), dict) else {},
                    ))
                except Exception:
                    continue
            if out:
                return PersonalizationSuggestionResponse(rules=out, ai_meta=meta)

        # Deterministic rule suggestions from real device/returning metrics
        rules = []
        ret = req.overview.get("returningVisitors", 0)
        new_v = req.overview.get("newVisitors", 0)
        mob = next((d for d in req.devices if d.get("name") == "Mobile"), {"count": 0, "percentage": 0})
        top_page = req.top_pages[0].get("path", "/") if req.top_pages else "/"

        rules.append(PersonalizationRuleSuggestion(
            name="Welcome First-Time Visitors with Value Guided CTA",
            description="Shows an introductory quick-start banner and clear primary CTA to new anonymous visitors.",
            target_segment="NEW_VISITOR",
            conditions={"visitorType": "new", "consentRequired": True},
            action_type="CTA_OVERRIDE",
            action_payload={"ctaText": f"Explore {req.industry or 'Solutions'}", "subText": "New here? See how it works in 60 seconds."},
            related_page=top_page,
            reason=f"{new_v} new visitors landed recently; guiding first-time visitors lowers initial bounce rate ({req.overview.get('bounceRate', 0)}%).",
            supporting_data={"newVisitors": new_v, "bounceRate": f"{req.overview.get('bounceRate', 0)}%"},
        ))

        if mob.get("percentage", 0) >= 20 or mob.get("count", 0) > 0:
            rules.append(PersonalizationRuleSuggestion(
                name="Mobile Sticky Quick-Action Bar",
                description="Prioritizes a compact tap-friendly CTA for mobile viewport sessions.",
                target_segment="MOBILE",
                conditions={"deviceType": "mobile", "consentRequired": True},
                action_type="BANNER_MESSAGE",
                action_payload={"bannerText": "Tap to request instant info", "buttonLabel": "Get Started"},
                related_page=top_page,
                reason=f"Mobile visitors represent {mob.get('percentage', 0)}% ({mob.get('count', 0)} sessions) of tracked traffic.",
                supporting_data={"mobilePercentage": f"{mob.get('percentage', 0)}%", "mobileSessions": mob.get("count", 0)},
            ))
        else:
            rules.append(PersonalizationRuleSuggestion(
                name="Returning Evaluator Fast-Track Reminder",
                description="Surfaces direct consultation/conversion CTA for visitors returning for a 2nd+ session.",
                target_segment="RETURNING_VISITOR",
                conditions={"visitorType": "returning", "minSessions": 2, "consentRequired": True},
                action_type="CONTENT_RECOMMENDATION",
                action_payload={"headline": "Welcome back", "ctaText": "Continue Where You Left Off"},
                related_page=top_page,
                reason=f"Observed {ret} returning visitors actively re-evaluating your site.",
                supporting_data={"returningVisitors": ret},
            ))

        return PersonalizationSuggestionResponse(rules=rules, ai_meta=meta)

    # -------------------------------------------------------------
    # MODULE 6: AI BUSINESS INSIGHTS
    # -------------------------------------------------------------
    async def generate_business_insights(self, req: BusinessInsightsRequest) -> BusinessInsightResponse:
        system_prompt = (
            "You are an Executive SaaS Business Analyst. "
            "Clearly separate observed metrics from your AI interpretation. Never invent metrics not present in current_metrics or anomalies_detected."
        )
        prompt = f"""Generate a {req.period_type} Business Insight report ({req.period_label}) for {req.website_name} ({req.industry or 'General'}):
Business Context: {json.dumps(req.business_context)}
Current Period Metrics: {json.dumps(req.current_metrics)}
Previous Period Comparison Metrics: {json.dumps(req.previous_metrics)}
Detected Anomalies: {json.dumps(req.anomalies_detected)}
Top Pages: {json.dumps(req.top_pages[:6])}
Top Events: {json.dumps(req.top_events[:8])}

Return STRICT JSON:
{{
  "insight_title": "Concise executive headline",
  "summary": "Balanced overview of website performance & visitor behaviour during {req.period_label}",
  "opportunity_or_problem": "Primary growth opportunity or performance bottleneck observed",
  "recommended_action": "Top recommended action tied directly to data",
  "action_plan": ["Step 1", "Step 2", "Step 3"],
  "priority": "HIGH | MEDIUM | LOW",
  "confidence_level": 0.88
}}"""

        parsed, meta = await self._call_llm_json(
            prompt, system_prompt, req.provider_override, req.model_override
        )
        if parsed and parsed.get("insight_title"):
            try:
                prio = str(parsed.get("priority", "MEDIUM")).upper()
                return BusinessInsightResponse(
                    insight_title=str(parsed.get("insight_title")),
                    summary=str(parsed.get("summary", "")),
                    opportunity_or_problem=str(parsed.get("opportunity_or_problem", "")),
                    recommended_action=str(parsed.get("recommended_action", "")),
                    action_plan=[str(x) for x in (parsed.get("action_plan") or [])],
                    priority=prio if prio in ("HIGH", "MEDIUM", "LOW") else "MEDIUM",
                    confidence_level=min(1.0, max(0.0, float(parsed.get("confidence_level", 0.85)))),
                    ai_meta=meta,
                )
            except Exception as err:
                logger.warning(f"BusinessInsight validation failed: {err}")

        curr = req.current_metrics
        prev = req.previous_metrics or {}
        sessions = curr.get("totalSessions", 0)
        prev_sessions = prev.get("totalSessions", 0)
        bounce = curr.get("bounceRate", 0)
        delta_pct = (
            round(((sessions - prev_sessions) / prev_sessions) * 100)
            if prev_sessions > 0
            else None
        )
        anomaly_txt = req.anomalies_detected[0].get("message") if req.anomalies_detected else None

        return BusinessInsightResponse(
            insight_title=f"{req.period_type.title()} Performance Brief: {sessions} Sessions ({req.period_label})",
            summary=(
                f"During {req.period_label}, {req.website_name} recorded {sessions} sessions, "
                f"{curr.get('uniqueVisitors', 0)} unique visitors, {curr.get('totalPageViews', 0)} page views, "
                f"and a {bounce}% bounce rate."
                + (f" Session volume shifted {delta_pct:+d}% vs previous period." if delta_pct is not None else "")
            ),
            opportunity_or_problem=anomaly_txt
            or (
                f"Bounce rate sits at {bounce}% — reducing early exits on top landing pages is the highest-leverage conversion gain."
                if bounce >= 50
                else f"Healthy multi-page engagement ({curr.get('pagesPerSession', 0)} pages/session); opportunity to scale top traffic acquisition channels."
            ),
            recommended_action=(
                f"Review top exit pages and deploy an approved personalization/CTA optimization targeting high-bounce routes."
                if bounce >= 50
                else "Double down on your highest-performing pages and expand conversion goal tracking."
            ),
            action_plan=[
                f"Audit bounce and exit behaviour on top route ({req.top_pages[0].get('path', '/') if req.top_pages else '/'}).",
                "Review and approve top AI-suggested Personalization Rule for primary segment.",
                "Verify conversion event tracking captures completed leads/orders accurately.",
            ],
            priority="HIGH" if (bounce >= 65 or len(req.anomalies_detected) > 0) else "MEDIUM",
            confidence_level=0.82 if sessions >= 5 else 0.65,
            ai_meta=meta,
        )

    # -------------------------------------------------------------
    # PHASE 4: AI NOTIFICATION TEMPLATE GENERATOR
    # -------------------------------------------------------------
    async def generate_notification_template(
        self, req: NotificationTemplateRequest
    ) -> NotificationTemplateResponse:
        allowed_vars = [
            "business_name", "business_owner", "customer_name", "customer_email",
            "customer_phone", "lead_id", "lead_status", "assigned_to",
            "product_name", "service_name", "appointment_date", "appointment_time",
        ]
        system_prompt = (
            "You are a Business Communication Copywriter. Write compliant, concise, high-converting notification templates. "
            f"Use ONLY these template variables with double braces when needed: {', '.join('{{' + v + '}}' for v in allowed_vars)}."
        )
        prompt = f"""Generate a {req.channel} notification template for:
Business Name: {req.business_name}
Industry: {req.industry or 'General'}
Business Description: {req.business_description or 'N/A'}
Purpose: {req.purpose}
Target Customer Type: {req.customer_type}
Tone: {req.tone}
Language: {req.language}
User Request: {req.prompt}

Return STRICT JSON:
{{
  "suggested_name": "Short descriptive template title",
  "subject": "Email subject or Push notification title (null for SMS/WhatsApp body-only)",
  "body": "Full message body in {req.language} using valid {{{{variable}}}} placeholders",
  "variables_used": ["customer_name", "business_name"],
  "meta_template_note": "Compliance note (e.g. WhatsApp Meta utility template guideline or SMS DLT variable note)"
}}"""

        parsed, meta = await self._call_llm_json(
            prompt, system_prompt, req.provider_override, req.model_override
        )
        if parsed and parsed.get("body"):
            return NotificationTemplateResponse(
                suggested_name=str(parsed.get("suggested_name") or f"{req.channel} - {req.purpose}"),
                subject=str(parsed["subject"]) if parsed.get("subject") else None,
                body=str(parsed["body"]),
                variables_used=[str(v) for v in (parsed.get("variables_used") or [])],
                meta_template_note=str(parsed.get("meta_template_note")) if parsed.get("meta_template_note") else None,
                ai_meta=meta,
            )

        # Deterministic multilingual fallback (English / Hindi / Marathi)
        lang = req.language.strip().lower()
        ch = req.channel.upper()
        if "marathi" in lang:
            subj = f"{{{{business_name}}}} - {req.purpose}" if ch in ("EMAIL", "PUSH") else None
            body = (
                "नमस्कार {{customer_name}}, {{business_name}} कडून तुमच्या {{product_name}} चौकशीबद्दल धन्यवाद. "
                "आमचे प्रतिनिधी {{assigned_to}} लवकरच तुमच्याशी ({{customer_phone}}) संपर्क साधतील."
            )
        elif "hindi" in lang:
            subj = f"{{{{business_name}}}} - {req.purpose}" if ch in ("EMAIL", "PUSH") else None
            body = (
                "नमस्ते {{customer_name}}, {{business_name}} में आपकी {{product_name}} पूछताछ के लिए धन्यवाद। "
                "हमारे प्रतिनिधि {{assigned_to}} जल्द ही आपसे संपर्क करेंगे।"
            )
        else:
            subj = f"{{{{business_name}}}}: {req.purpose} (#{{{{lead_id}}}})" if ch in ("EMAIL", "PUSH") else None
            body = (
                f"Hello {{{{customer_name}}}}, thank you for contacting {{{{business_name}}}} regarding {{{{product_name}}}}. "
                f"Your request (#{{{{lead_id}}}}) is assigned to {{{{assigned_to}}}}, who will connect with you shortly."
            )

        note = (
            "WhatsApp template must be approved in Meta Business Manager before sending outside the 24h window."
            if ch == "WHATSAPP"
            else "Ensure SMS template matches your registered DLT template if sending in India."
            if ch == "SMS"
            else None
        )
        return NotificationTemplateResponse(
            suggested_name=f"{req.purpose} ({req.language})",
            subject=subj,
            body=body,
            variables_used=["customer_name", "business_name", "product_name", "lead_id", "assigned_to"],
            meta_template_note=note,
            ai_meta=meta,
        )

    # -------------------------------------------------------------
    # ADVANCED ANALYTICS: ASK ANALYTICS AI COPILOT
    # -------------------------------------------------------------
    async def ask_analytics_copilot(self, req: AnalyticsCopilotRequest) -> AnalyticsCopilotResponse:
        system_prompt = (
            "You are WebPilot Analytics Copilot. Answer the user's question strictly using the provided "
            "real analytics snapshot. Never invent numbers not present in the snapshot. Keep the answer "
            "concise, clear, and actionable."
        )
        prompt = f"""User Question: {req.question}

Analytics Snapshot (JSON):
{json.dumps(req.analytics_snapshot, default=str)[:4500]}

Return STRICT JSON:
{{
  "answer": "Clear direct answer citing exact numbers from the snapshot",
  "highlights": ["Key metric highlight 1", "Key metric highlight 2"],
  "suggested_actions": ["Actionable next step 1", "Actionable next step 2"]
}}"""

        parsed, meta = await self._call_llm_json(
            prompt, system_prompt, req.provider_override, req.model_override
        )
        if parsed and parsed.get("answer"):
            return AnalyticsCopilotResponse(
                answer=str(parsed["answer"]),
                highlights=[str(x) for x in (parsed.get("highlights") or [])][:5],
                suggested_actions=[str(x) for x in (parsed.get("suggested_actions") or [])][:4],
                ai_meta=meta,
            )

        # Honest deterministic fallback grounded in snapshot
        snap = req.analytics_snapshot or {}
        ov = snap.get("overview") or {}
        pages = snap.get("topPages") or []
        sources = snap.get("topSources") or []
        funnel = snap.get("funnel") or []
        q = req.question.lower()

        answer = (
            f"Over the selected range ({snap.get('range', '30d')}), your website recorded "
            f"{ov.get('uniqueVisitors', 0)} unique visitors, {ov.get('totalSessions', 0)} sessions, "
            f"and {ov.get('totalPageViews', 0)} pageviews ({ov.get('bounceRate', 0)}% bounce rate, "
            f"{ov.get('conversionRate', 0)}% conversion rate)."
        )
        if "bounce" in q or "exit" in q:
            if pages:
                worst = max(pages, key=lambda p: p.get("bounceRate", 0))
                answer = f"Overall bounce rate is {ov.get('bounceRate', 0)}%. Highest bounce page is {worst.get('path')} at {worst.get('bounceRate', 0)}% ({worst.get('views', 0)} views)."
        elif "source" in q or "traffic" in q or "campaign" in q:
            if sources:
                top_s = sources[0]
                answer = f"Top source is {top_s.get('name')} with {top_s.get('sessions', 0)} sessions ({top_s.get('bounceRate', 0)}% bounce rate, {top_s.get('conversions', 0)} conversions)."
        elif "funnel" in q or "convert" in q or "lead" in q:
            if funnel:
                last_step = funnel[-1]
                answer = f"Total conversions: {ov.get('totalConversions', 0)} ({ov.get('conversionRate', 0)}% of sessions). Final funnel step '{last_step.get('step')}' reached {last_step.get('count', 0)} ({last_step.get('percentage', 0)}%)."

        highlights = []
        if pages:
            highlights.append(f"Top page: {pages[0].get('path')} ({pages[0].get('views', 0)} views)")
        if sources:
            highlights.append(f"Top channel: {sources[0].get('name')} ({sources[0].get('sessions', 0)} sessions)")

        return AnalyticsCopilotResponse(
            answer=answer,
            highlights=highlights,
            suggested_actions=[
                "Configure a Custom Funnel matching your key landing pages and form_submit events.",
                "Monitor high-bounce pages and add clearer primary CTAs.",
            ],
            ai_meta=meta,
        )


intelligence_service = IntelligenceService()
