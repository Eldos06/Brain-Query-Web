from uuid import UUID

from pydantic import BaseModel, Field


class GenerationCreate(BaseModel):
    source_ids: list[UUID] = Field(min_length=1)
    language: str = "English"
    card_count: int = Field(default=20, ge=1, le=100)
    card_type: str = "question_answer"


class GenerationJobRead(BaseModel):
    id: UUID
    status: str

