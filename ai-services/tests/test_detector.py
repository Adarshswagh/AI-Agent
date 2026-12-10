import unittest
from unittest.mock import AsyncMock, patch
import sys
import os

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.models.industry import WebsiteAnalysisRequest, IndustryDetectionResponse
from app.services.detector import detector_service


class TestIndustryDetector(unittest.IsolatedAsyncioTestCase):
    async def test_deterministic_fallback_when_providers_unavailable(self):
        with patch("app.services.detector.ai_provider_manager.generate_analysis", new=AsyncMock(
            return_value={"success": False, "error": "No credentials configured"}
        )):
            req = WebsiteAnalysisRequest(
                url="https://example-shop.com",
                title="Online Apparel Store & Checkout",
                meta_description="Buy clothing and apparel online with fast cart checkout.",
                headings=["Shop Products", "Summer Sale"],
                navigation=["Shop", "Cart", "Checkout", "Contact"],
                extracted_text="Browse our online store products and add items to your shopping cart.",
            )
            res = await detector_service.detect_industry(req)
            self.assertIsInstance(res, IndustryDetectionResponse)
            self.assertEqual(res.industry_slug, "ecommerce")
            self.assertEqual(res.provider_used, "deterministic-rule-based-fallback")
            self.assertGreaterEqual(res.confidence_score, 0.5)

    async def test_custom_industry_from_ai_provider_response(self):
        mock_json = """{
          "industry": "Pet Care & Veterinary",
          "industry_slug": "pet-care-veterinary",
          "sub_industry": "Veterinary Clinics",
          "business_type": "Local Service Business",
          "business_description": "Provides veterinary wellness exams and grooming.",
          "detected_categories": ["Wellness Exams", "Grooming"],
          "products": ["Pet Vaccines"],
          "services": ["Emergency Vet Care"],
          "important_website_pages": ["/services", "/book"],
          "suggested_dynamic_fields": [
            {"key": "pet_species", "label": "Pet Species", "type": "select", "required": true}
          ],
          "confidence_score": 0.94,
          "supporting_evidence": "Navigation and headings focus on veterinary checkups."
        }"""
        with patch("app.services.detector.ai_provider_manager.generate_analysis", new=AsyncMock(
            return_value={"success": True, "response": mock_json, "provider": "openai-gpt-4o-mini"}
        )):
            req = WebsiteAnalysisRequest(
                url="https://happy-paws.example",
                title="Happy Paws Veterinary Clinic",
                headings=["Book Vet Appointment"],
                navigation=["Services", "Team"],
            )
            res = await detector_service.detect_industry(req)
            self.assertEqual(res.industry, "Pet Care & Veterinary")
            self.assertEqual(res.industry_slug, "pet-care-veterinary")
            self.assertEqual(res.provider_used, "openai-gpt-4o-mini")
            self.assertEqual(res.suggested_dynamic_fields[0].key, "pet_species")

    async def test_malformed_llm_json_falls_back_safely(self):
        with patch("app.services.detector.ai_provider_manager.generate_analysis", new=AsyncMock(
            return_value={"success": True, "response": "NOT VALID JSON {{{", "provider": "ollama-test"}
        )):
            req = WebsiteAnalysisRequest(
                url="https://cloud-crm.example",
                title="Cloud SaaS Platform for Developers",
                headings=["API Integration", "Developer Dashboard"],
                navigation=["Features", "Pricing"],
            )
            res = await detector_service.detect_industry(req)
            self.assertEqual(res.industry_slug, "saas-software")
            self.assertEqual(res.provider_used, "deterministic-rule-based-fallback")


if __name__ == "__main__":
    unittest.main()
