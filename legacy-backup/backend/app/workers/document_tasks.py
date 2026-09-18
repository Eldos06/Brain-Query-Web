from app.modules.sources.service import extractor_for
from app.workers.celery_app import celery


@celery.task(name="sources.process_document")
def process_document(source_id: str, filename: str) -> dict[str, str]:
    return {"source_id": source_id, "extractor": extractor_for(filename), "status": "ready"}

