from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List
from app.services.ollama import ollama_service

router = APIRouter(prefix="/agent", tags=["AI Agent"])


class AgentPromptRequest(BaseModel):
    prompt: str
    model: Optional[str] = "llama3.2"
    system_prompt: Optional[str] = "You are WebPilot AI, an autonomous intelligent web analysis and pilot agent."


class AgentStatusResponse(BaseModel):
    ollama_running: bool
    version: Optional[str] = None
    installed_models: List[str] = []


@router.get("/status", response_model=AgentStatusResponse)
async def get_agent_status():
    """Check local Ollama server status and list installed local models."""
    status = await ollama_service.check_status()
    models = await ollama_service.list_models() if status["available"] else []
    return AgentStatusResponse(
        ollama_running=status["available"],
        version=status["version"],
        installed_models=models,
    )


@router.post("/run")
async def run_local_agent(request: AgentPromptRequest):
    """Run an autonomous prompt against the local AI model."""
    status = await ollama_service.check_status()
    if not status["available"]:
        raise HTTPException(
            status_code=503,
            detail="Local Ollama service is not running. Please launch Ollama Desktop or run 'ollama serve'.",
        )

    result = await ollama_service.generate_response(
        prompt=request.prompt,
        model=request.model or "llama3.2",
        system_prompt=request.system_prompt,
    )
    return result

