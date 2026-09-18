from uuid import UUID, uuid4

from app.modules.generation.schemas import GenerationCreate
from app.workers.generation_tasks import generate_flashcards


def queue_generation(payload: GenerationCreate) -> UUID:
    job_id = uuid4()
    generate_flashcards.delay(str(job_id), payload.model_dump(mode="json"))
    return job_id
