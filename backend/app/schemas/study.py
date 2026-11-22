from datetime import date

from pydantic import BaseModel, Field


class StudyRecord(BaseModel):
    id: str = Field(min_length=8, max_length=64, pattern=r"^[A-Za-z0-9-]+$")
    date: date
    count: int = Field(ge=1, le=10_000)


class StudySummary(BaseModel):
    days: dict[str, int]
    today: str
