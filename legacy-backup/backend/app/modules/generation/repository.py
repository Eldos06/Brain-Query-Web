from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.generation.models import GenerationJob


class GenerationRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def add(self, job: GenerationJob) -> GenerationJob:
        self.session.add(job)
        await self.session.flush()
        return job

