import httpx
from typing import Dict, Any, List, Optional
import logging

logger = logging.getLogger("webpilot-ai-services.ollama")

OLLAMA_BASE_URL = "http://127.0.0.1:11434"


class OllamaService:
    def __init__(self, base_url: str = OLLAMA_BASE_URL):
        self.base_url = base_url

    async def check_status(self) -> Dict[str, Any]:
        """Check if local Ollama server is running."""
        try:
            async with httpx.AsyncClient(timeout=3.0) as client:
                res = await client.get(f"{self.base_url}/api/version")
                if res.status_code == 200:
                    return {"available": True, "version": res.json().get("version")}
        except Exception as e:
            logger.warning(f"Ollama connection check failed: {e}")
        return {"available": False, "version": None}

    async def list_models(self) -> List[str]:
        """List locally downloaded Ollama models."""
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                res = await client.get(f"{self.base_url}/api/tags")
                if res.status_code == 200:
                    models = res.json().get("models", [])
                    return [m["name"] for m in models]
        except Exception as e:
            logger.warning(f"Failed to list Ollama models: {e}")
        return []

    async def generate_response(
        self, prompt: str, model: str = "llama3.2", system_prompt: Optional[str] = None
    ) -> Dict[str, Any]:
        """Run inference on the local Ollama LLM."""
        payload: Dict[str, Any] = {
            "model": model,
            "prompt": prompt,
            "stream": False,
        }
        if system_prompt:
            payload["system"] = system_prompt

        try:
            async with httpx.AsyncClient(timeout=120.0) as client:
                res = await client.post(f"{self.base_url}/api/generate", json=payload)
                if res.status_code == 200:
                    data = res.json()
                    return {
                        "success": True,
                        "response": data.get("response"),
                        "model": model,
                        "total_duration": data.get("total_duration"),
                    }
                else:
                    return {
                        "success": False,
                        "error": f"Ollama returned status {res.status_code}: {res.text}",
                    }
        except Exception as e:
            logger.error(f"Ollama inference error: {e}")
            return {"success": False, "error": str(e)}


ollama_service = OllamaService()

