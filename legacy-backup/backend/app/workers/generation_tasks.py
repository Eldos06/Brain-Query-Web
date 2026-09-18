from app.workers.celery_app import celery


@celery.task(name="generation.generate_flashcards")
def generate_flashcards(job_id: str, payload: dict) -> dict:
    # Call integrations.ai here, then persist validated cards through the generation repository.
    return {"job_id": job_id, "status": "completed", "requested": payload["card_count"]}

