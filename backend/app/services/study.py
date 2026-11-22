import json
from datetime import date

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import DATA_DIR
from app.models.review import StudyReview
from app.schemas.study import StudyRecord


def summary(db: Session) -> dict[str, object]:
    rows = db.execute(select(StudyReview.reviewed_on, func.sum(StudyReview.count)).group_by(StudyReview.reviewed_on))
    return {"days": {day.isoformat(): count for day, count in rows}, "today": date.today().isoformat()}


def record(db: Session, payload: StudyRecord) -> dict[str, object]:
    if payload.date > date.today():
        raise ValueError("Study date must not be in the future.")
    existing = db.get(StudyReview, payload.id)
    if existing:
        if existing.reviewed_on != payload.date or existing.count != payload.count:
            raise ValueError("This study event was already saved with different details.")
        return summary(db)
    db.add(StudyReview(id=payload.id, reviewed_on=payload.date, count=payload.count))
    db.commit()
    return summary(db)


def import_legacy_study_data(db: Session) -> None:
    if db.scalar(select(StudyReview.id).limit(1)) is not None:
        return
    legacy_file = DATA_DIR / "study.json"
    if not legacy_file.exists():
        return
    try:
        events = json.loads(legacy_file.read_text(encoding="utf-8"))
        reviews = [StudyReview(id=item["id"], reviewed_on=date.fromisoformat(item["date"]), count=item["count"]) for item in events if isinstance(item, dict)]
    except (json.JSONDecodeError, KeyError, TypeError, ValueError):
        return
    if reviews:
        db.add_all(reviews)
        db.commit()
