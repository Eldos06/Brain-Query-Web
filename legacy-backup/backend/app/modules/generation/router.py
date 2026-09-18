from uuid import uuid4

from fastapi import APIRouter, status

from app.modules.generation.schemas import GenerationCreate, GenerationJobRead
from app.workers.generation_tasks import generate_flashcards

router = APIRouter()


@router.post("", response_model=GenerationJobRead, status_code=status.HTTP_202_ACCEPTED)
async def create_generation(payload: GenerationCreate) -> GenerationJobRead:
    job_id = uuid4()
    generate_flashcards.delay(str(job_id), payload.model_dump(mode="json"))
    return GenerationJobRead(id=job_id, status="queued")

