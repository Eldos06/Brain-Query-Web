"""Small server-side proxy for the study chat (any OpenAI-compatible API: Groq, OpenRouter, xAI...)."""

import json
import os
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from fastapi import APIRouter, HTTPException

from app.schemas.chat import ChatRequest, ChatResponse

router = APIRouter(prefix="/chat", tags=["chat"])

DEFAULT_BASE_URL = "https://api.groq.com/openai/v1"
DEFAULT_MODEL = "llama-3.3-70b-versatile"
SYSTEM_PROMPT = (
    "You are BrainQuery's friendly study helper. Explain ideas clearly, encourage learning, "
    "and keep replies concise. If asked for homework answers, guide the student through the reasoning."
)


@router.post("", response_model=ChatResponse)
def chat(payload: ChatRequest) -> ChatResponse:
    api_key = os.getenv("AI_API_KEY") or os.getenv("XAI_API_KEY")
    model = os.getenv("AI_MODEL") or os.getenv("GROK_MODEL") or DEFAULT_MODEL
    base_url = (os.getenv("AI_BASE_URL") or DEFAULT_BASE_URL).rstrip("/")
    if not api_key:
        raise HTTPException(status_code=503, detail="AI chat is not configured yet. Set AI_API_KEY in backend/.env and restart the server.")

    messages = [{"role": "system", "content": SYSTEM_PROMPT}] + [
        {"role": message.role, "content": message.text.strip()} for message in payload.messages
    ]
    if not any(message["role"] == "user" for message in messages):
        raise HTTPException(status_code=400, detail="Add a question before sending.")

    request = Request(
        f"{base_url}/chat/completions",
        data=json.dumps({"model": model, "messages": messages, "max_tokens": 700, "stream": False}).encode(),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
            "User-Agent": "BrainQuery/1.0",
        },
        method="POST",
    )
    try:
        with urlopen(request, timeout=60) as response:
            data = json.loads(response.read())
    except HTTPError as error:
        if error.code in (401, 403):
            raise HTTPException(status_code=502, detail="The AI provider rejected the request. Check AI_API_KEY and your account limits/credits.") from error
        if error.code in (400, 404):
            raise HTTPException(status_code=502, detail="The AI provider could not accept this request. Check AI_MODEL and AI_BASE_URL in backend/.env.") from error
        if error.code == 429:
            raise HTTPException(status_code=429, detail="The AI is busy right now (or the free limit is reached). Please wait a moment and try again.") from error
        raise HTTPException(status_code=502, detail="The AI could not answer right now. Please try again.") from error
    except (TimeoutError, URLError) as error:
        raise HTTPException(status_code=504, detail="The AI took too long to respond. Please try again.") from error
    except json.JSONDecodeError as error:
        raise HTTPException(status_code=502, detail="The AI returned an unexpected response. Please try again.") from error

    try:
        reply = (data["choices"][0]["message"]["content"] or "").strip()
    except (KeyError, IndexError, TypeError) as error:
        raise HTTPException(status_code=502, detail="The AI could not provide a text reply. Please try another question.") from error
    if not reply:
        raise HTTPException(status_code=502, detail="The AI returned an empty reply. Please try another question.")
    return ChatResponse(reply=reply)
