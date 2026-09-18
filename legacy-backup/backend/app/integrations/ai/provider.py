from app.core.config import settings
from app.integrations.ai.base import AIProvider


class UnconfiguredAIProvider:
    async def generate(self, prompt: str) -> str:
        raise RuntimeError(f"Configure the {settings.ai_provider} AI provider before generating cards")


def build_ai_provider() -> AIProvider:
    return UnconfiguredAIProvider()

