from celery import Celery

from app.core.config import settings

celery = Celery(
    "brainquery",
    broker=settings.celery_broker_url,
    backend=settings.celery_result_backend,
    include=["app.workers.generation_tasks", "app.workers.document_tasks"],
)
celery.conf.update(task_track_started=True, task_serializer="json", result_serializer="json")

