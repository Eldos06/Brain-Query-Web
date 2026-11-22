from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.dependencies import get_db
from app.schemas.study import StudyRecord, StudySummary
from app.services import study as study_service

router = APIRouter(prefix="/study", tags=["study"])


@router.get("", response_model=StudySummary)
def get_study_summary(db: Session = Depends(get_db)) -> dict[str, object]:
    return study_service.summary(db)


@router.post("", response_model=StudySummary)
def record_study(payload: StudyRecord, db: Session = Depends(get_db)) -> dict[str, object]:
    try:
        return study_service.record(db, payload)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
