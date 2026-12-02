"""Small server-side proxy for the Gemini study chat."""

import json
import os
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from fastapi import APIRouter, HTTPException

from app.schemas.chat import ChatRequest, ChatResponse

router = APIRouter(prefix="/chat", tags=["chat"])
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")


@router.post("", response_model=ChatResponse)
def chat(payload: ChatRequest) -> ChatResponse:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise HTTPException(status_code=503, detail="Gemini chat is not configured yet. Set GEMINI_API_KEY on the server and restart it.")

    contents = [
        {"role": message.role, "parts": [{"text": message.text.strip()}]}
        for message in payload.messages
    ]
    if not any(message["role"] == "user" for message in contents):
        raise HTTPException(status_code=400, detail="Add a question before sending.")

    request = Request(
        f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent",
        data=json.dumps({
            "systemInstruction": {"parts": [{"text": "You are BrainQuery's friendly study helper. Explain ideas clearly, encourage learning, and keep replies concise. If asked for homework answers, guide the student through the reasoning."}]},
            "contents": contents,
            "generationConfig": {"maxOutputTokens": 700},
        }).encode(),
        headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
        method="POST",
    )
    try:
        with urlopen(request, timeout=35) as response:
            data = json.loads(response.read())
    except HTTPError as error:
        try:
            provider_error = json.loads(error.read()).get("error", {}).get("message", "")
        except (json.JSONDecodeError, AttributeError):
            provider_error = ""
        if error.code == 403 and "free tier is not available" in provider_error.lower():
            raise HTTPException(status_code=503, detail="Gemini says this Google project does not have free tier access. Billing must be enabled for the project in Google AI Studio before chat can reply.") from error
        if error.code in (400, 401, 403):
            raise HTTPException(status_code=502, detail="Gemini could not accept this request. Check the API key, project access, and model settings.") from error
        if error.code == 429:
            raise HTTPException(status_code=429, detail="Gemini is busy right now. Please wait a moment and try again.") from error
        raise HTTPException(status_code=502, detail="Gemini could not answer right now. Please try again.") from error
    except (TimeoutError, URLError) as error:
        raise HTTPException(status_code=504, detail="Gemini took too long to respond. Please try again.") from error
    except (json.JSONDecodeError, KeyError, IndexError, TypeError) as error:
        raise HTTPException(status_code=502, detail="Gemini returned an unexpected response. Please try again.") from error

    try:
        reply = "".join(part.get("text", "") for part in data["candidates"][0]["content"]["parts"]).strip()
    except (KeyError, IndexError, TypeError) as error:
        raise HTTPException(status_code=502, detail="Gemini could not provide a text reply. Please try another question.") from error
    if not reply:
        raise HTTPException(status_code=502, detail="Gemini returned an empty reply. Please try another question.")
    return ChatResponse(reply=reply)
