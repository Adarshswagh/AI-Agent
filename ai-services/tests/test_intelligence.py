import unittest
from unittest.mock import AsyncMock, MagicMock, patch
import sys
import os

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.services.providers import OpenAIProvider
from app.services.intelligence import intelligence_service
from app.models.intelligence import (
    BusinessUnderstandingRequest,
    BehaviourAnalysisRequest,
    RecommendationRequest,
    PersonalizationSuggestionRequest,
    BusinessInsightsRequest,
    NotificationTemplateRequest,
)


class TestPhase3Intelligence(unittest.IsolatedAsyncioTestCase):
    async def test_openai_provider_retries_on_429_and_tracks_tokens(self):
        provider = OpenAIProvider(model_override="gpt-4o-mini")
        provider.api_key = "sk-test-valid-key-123456"

        rate_limited_res = MagicMock()
        rate_limited_res.status_code = 429
        rate_limited_res.text = "Rate limited"

        ok_res = MagicMock()
        ok_res.status_code = 200
        ok_res.json.return_value = {
            "choices": [{"message": {"content": '{"status":"ok"}'}}],
            "usage": {"prompt_tokens": 120, "completion_tokens": 45, "total_tokens": 165},
        }

        mock_client = AsyncMock()
        mock_client.__aenter__.return_value = mock_client
        mock_client.__aexit__.return_value = False
        mock_client.post.side_effect = [rate_limited_res, ok_res]

        with patch("httpx.AsyncClient", return_value=mock_client), patch("asyncio.sleep", new=AsyncMock()):
            res = await provider.generate_json(prompt="Analyze business", system_prompt="Return JSON")

        self.assertTrue(res["success"])
        self.assertEqual(res["provider"], "openai")
        self.assertEqual(res["prompt_tokens"], 120)
        self.assertEqual(res["completion_tokens"], 45)
        self.assertEqual(res["total_tokens"], 165)

    async def test_business_understanding_openai_and_fallback_solar(self):
        req = BusinessUnderstandingRequest(
            website_id="site-solar-1",
            website_name="SunPeak Solar",
            website_url="https://sunpeak.example",
            industry="Solar & Renewable Energy",
            business_name="SunPeak Rooftop Systems",
            selected_categories=["Residential Solar", "Commercial Solar"],
            dynamic_fields=[{"key": "system_capacity", "label": "Capacity (kW)", "value": "5kW - 50kW"}],
        )

        # Fallback path when no API key is set
        with patch("app.services.intelligence.ai_provider_manager.generate_analysis", new=AsyncMock(
            return_value={"success": False, "error": "No key"}
        )):
            res = await intelligence_service.analyze_business_context(req)
            self.assertEqual(res.ai_meta.provider_used, "deterministic-fallback")
            self.assertFalse(res.ai_meta.is_llm_generated)
            self.assertTrue(len(res.industry_kpis) >= 3)
            self.assertTrue(any("Capacity (kW)" in s for s in res.configuration_signals))

        # OpenAI path
        mock_llm = """{
          "industry_summary": "SunPeak delivers rooftop photovoltaic solar installations for homes and SMEs.",
          "business_model": "Solar EPC & Lead Generation",
          "target_audience": ["Homeowners", "Warehouse Operators"],
          "products_and_services": ["5kW Residential Solar", "Commercial Net Metering"],
          "business_goals": ["Capture rooftop site survey leads"],
          "industry_kpis": [{"name": "Survey Booking Rate", "target_focus": "Surveys / Visitors", "why_it_matters": "Drives solar installation pipeline"}],
          "site_structure_summary": "Landing -> Savings Calculator -> Quote Request",
          "configuration_signals": ["Capacity (kW): 5kW - 50kW"],
          "confidence_score": 0.94
        }"""
        with patch("app.services.intelligence.ai_provider_manager.generate_analysis", new=AsyncMock(
            return_value={
                "success": True,
                "response": mock_llm,
                "provider": "openai",
                "model": "gpt-4o-mini",
                "prompt_tokens": 300,
                "completion_tokens": 110,
                "total_tokens": 410,
                "duration_ms": 640,
            }
        )):
            res = await intelligence_service.analyze_business_context(req)
            self.assertTrue(res.ai_meta.is_llm_generated)
            self.assertEqual(res.ai_meta.provider_used, "openai")
            self.assertEqual(res.ai_meta.total_tokens, 410)
            self.assertEqual(res.business_model, "Solar EPC & Lead Generation")

    async def test_behaviour_recommendations_personalization_insights_fallback(self):
        no_llm = AsyncMock(return_value={"success": False, "error": "Offline"})
        with patch("app.services.intelligence.ai_provider_manager.generate_analysis", new=no_llm):
            beh_req = BehaviourAnalysisRequest(
                website_id="site-1",
                website_name="Test Store",
                website_url="https://store.example",
                industry="E-commerce",
                overview={"uniqueVisitors": 12, "totalSessions": 18, "bounceRate": 62, "avgSessionDuration": 48, "pagesPerSession": 2.4, "newVisitors": 8, "returningVisitors": 4},
                top_pages=[{"path": "/pricing", "views": 22, "bounceRate": 68, "avgDuration": 12, "exits": 9}],
                sources=[{"name": "Google", "sessions": 10, "bounceRate": 50}],
                devices=[{"name": "Mobile", "count": 11, "percentage": 61}, {"name": "Desktop", "count": 7, "percentage": 39}],
                high_interest_candidates=[{"visitorId": "v1", "totalSessions": 3, "inferredInterestScore": 72}],
            )
            beh_res = await intelligence_service.analyze_behaviour(beh_req)
            self.assertIn("not confirmed", beh_res.inferred_intent_note.lower())
            self.assertTrue(len(beh_res.dropoff_patterns) >= 1)

            rec_req = RecommendationRequest(
                website_id="site-1",
                website_name="Test Store",
                website_url="https://store.example",
                industry="E-commerce",
                overview=beh_req.overview,
                pages=beh_req.top_pages,
                funnel=[{"step": "Page View", "count": 22}, {"step": "View", "count": 5}, {"step": "Checkout", "count": 1}, {"step": "Goal", "count": 0}],
            )
            rec_res = await intelligence_service.generate_recommendations(rec_req)
            self.assertTrue(len(rec_res.recommendations) >= 2)
            self.assertEqual(rec_res.recommendations[0].related_page, "/pricing")
            self.assertTrue(bool(rec_res.recommendations[0].supporting_data))

            pers_req = PersonalizationSuggestionRequest(
                website_id="site-1",
                website_name="Test Store",
                website_url="https://store.example",
                industry="E-commerce",
                overview=beh_req.overview,
                devices=beh_req.devices,
                top_pages=beh_req.top_pages,
            )
            pers_res = await intelligence_service.suggest_personalization_rules(pers_req)
            self.assertTrue(len(pers_res.rules) >= 2)

            ins_req = BusinessInsightsRequest(
                website_id="site-1",
                website_name="Test Store",
                website_url="https://store.example",
                industry="E-commerce",
                period_type="WEEKLY",
                period_label="Last 7 Days",
                current_metrics=beh_req.overview,
                previous_metrics={"totalSessions": 40, "bounceRate": 40},
                anomalies_detected=[{"type": "TRAFFIC_DROP", "severity": "HIGH", "message": "Session volume dropped 55%."}],
            )
            ins_res = await intelligence_service.generate_business_insights(ins_req)
            self.assertEqual(ins_res.priority, "HIGH")
            self.assertTrue(len(ins_res.action_plan) >= 3)

            tpl_req = NotificationTemplateRequest(
                business_name="SunPeak Solar",
                industry="Solar",
                channel="WHATSAPP",
                purpose="Solar Installation Enquiry",
                tone="Friendly",
                language="Marathi",
                prompt="Generate a professional WhatsApp message for a new solar installation enquiry",
            )
            tpl_res = await intelligence_service.generate_notification_template(tpl_req)
            self.assertIn("{{customer_name}}", tpl_res.body)
            self.assertIn("{{business_name}}", tpl_res.body)
            self.assertIsNotNone(tpl_res.meta_template_note)


if __name__ == "__main__":
    unittest.main()
