from typing import Protocol


class AIProvider(Protocol):
    async def generate(self, prompt: str) -> str: ...

