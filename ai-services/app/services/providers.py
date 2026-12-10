from abc import ABC, abstractmethod
from typing import Dict, Any, Optional
import asyncio
import logging
import time
import httpx
from app.core.config import get_settings
from app.services.ollama import OllamaService

logger = logging.getLogger("webpilot-ai-services.providers")


class BaseAIProvider(ABC):
    """Abstract base class for LLM inference providers."""

    name: str

    @abstractmethod
    async def is_available(self) -> bool:
        """Check whether provider credentials/runtime are available."""

    @abstractmethod
    async def generate_json(self, prompt: str, system_prompt: Optional[str] = None) -> Dict[str, Any]:
        """Generate a raw JSON string, token usage, and latency metadata."""


class OpenAIProvider(BaseAIProvider):
    """OpenAI Chat Completions provider using httpx, retries, and environment API key."""

    name = "openai"

    def __init__(self, model_override: Optional[str] = None):
        settings = get_settings()
        self.api_key = settings.OPENAI_API_KEY
        self.model = model_override or settings.OPENAI_MODEL
        self.base_url = settings.OPENAI_BASE_URL.rstrip("/")

    async def is_available(self) -> bool:
        return bool(self.api_key and self.api_key.strip() and not self.api_key.startswith("sk-your"))

    async def generate_json(self, prompt: str, system_prompt: Optional[str] = None) -> Dict[str, Any]:
        if not await self.is_available():
            return {"success": False, "error": "OpenAI API key is not configured"}

        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        messages.append({"role": "user", "content": prompt})

        max_attempts = 3
        last_error = "Unknown OpenAI error"

        for attempt in range(max_attempts):
            started = time.perf_counter()
            try:
                async with httpx.AsyncClient(timeout=45.0) as client:
                    res = await client.post(
                        f"{self.base_url}/chat/completions",
                        headers={
                            "Authorization": f"Bearer {self.api_key}",
                            "Content-Type": "application/json",
                        },
                        json={
                            "model": self.model,
                            "messages": messages,
                            "temperature": 0.2,
                            "response_format": {"type": "json_object"},
                        },
                    )
                    duration_ms = int((time.perf_counter() - started) * 1000)

                    if res.status_code == 200:
                        data = res.json()
                        content = data["choices"][0]["message"]["content"]
                        usage = data.get("usage") or {}
                        return {
                            "success": True,
                            "response": content,
                            "provider": "openai",
                            "model": self.model,
                            "prompt_tokens": int(usage.get("prompt_tokens", 0)),
                            "completion_tokens": int(usage.get("completion_tokens", 0)),
                            "total_tokens": int(usage.get("total_tokens", 0)),
                            "duration_ms": duration_ms,
                        }

                    last_error = f"OpenAI API returned HTTP {res.status_code}: {res.text[:250]}"
                    if res.status_code in (429, 500, 502, 503, 504) and attempt < max_attempts - 1:
                        await asyncio.sleep(1.5 * (2 ** attempt))
                        continue
                    return {"success": False, "error": last_error, "duration_ms": duration_ms}
            except Exception as e:
                last_error = str(e)
                logger.warning(f"OpenAI request attempt {attempt + 1} failed: {e}")
                if attempt < max_attempts - 1:
                    await asyncio.sleep(1.0 * (2 ** attempt))

        return {"success": False, "error": last_error}


class OllamaProvider(BaseAIProvider):
    """Local Ollama LLM provider."""

    name = "ollama"

    def __init__(self, model_override: Optional[str] = None):
        settings = get_settings()
        self.client = OllamaService(base_url=settings.OLLAMA_BASE_URL)
        self._selected_model: Optional[str] = model_override

    async def is_available(self) -> bool:
        status = await self.client.check_status()
        if not status.get("available"):
            return False
        models = await self.client.list_models()
        if not models:
            return False
        if not self._selected_model or self._selected_model not in models:
            self._selected_model = models[0]
        return True

    async def generate_json(self, prompt: str, system_prompt: Optional[str] = None) -> Dict[str, Any]:
        if not self._selected_model and not await self.is_available():
            return {"success": False, "error": "Ollama server or local models unavailable"}
        model = self._selected_model or "llama3.2"
        started = time.perf_counter()
        result = await self.client.generate_response(prompt=prompt, model=model, system_prompt=system_prompt)
        duration_ms = int((time.perf_counter() - started) * 1000)
        if result.get("success"):
            result["provider"] = "ollama"
            result["model"] = model
            result["prompt_tokens"] = 0
            result["completion_tokens"] = 0
            result["total_tokens"] = 0
            result["duration_ms"] = duration_ms
        return result


class AIProviderManager:
    """Routes AI requests through configured provider priority with optional tenant override."""

    async def get_provider_status(self) -> Dict[str, Any]:
        settings = get_settings()
        openai_p = OpenAIProvider()
        ollama_p = OllamaProvider()
        return {
            "configured_mode": settings.AI_PROVIDER,
            "openai_configured": await openai_p.is_available(),
            "openai_default_model": settings.OPENAI_MODEL,
            "ollama_available": await ollama_p.is_available(),
        }

    async def generate_analysis(
        self,
        prompt: str,
        system_prompt: Optional[str] = None,
        provider_override: Optional[str] = None,
        model_override: Optional[str] = None,
    ) -> Dict[str, Any]:
        settings = get_settings()
        mode = (provider_override or settings.AI_PROVIDER or "auto").lower()

        if mode == "deterministic":
            return {"success": False, "error": "Configured to deterministic fallback"}

        if mode == "openai":
            providers = [OpenAIProvider(model_override=model_override)]
        elif mode == "ollama":
            providers = [OllamaProvider(model_override=model_override)]
        else:
            providers = [
                OpenAIProvider(model_override=model_override),
                OllamaProvider(model_override=model_override if model_override and "gpt" not in model_override else None),
            ]

        errors = []
        for provider in providers:
            try:
                if await provider.is_available():
                    res = await provider.generate_json(prompt=prompt, system_prompt=system_prompt)
                    if res.get("success") and res.get("response"):
                        return res
                    errors.append(f"{provider.name}: {res.get('error')}")
            except Exception as err:
                errors.append(f"{provider.name}: {err}")

        return {
            "success": False,
            "error": "; ".join(errors) if errors else "No external AI credentials or local LLM available",
        }


ai_provider_manager = AIProviderManager()
