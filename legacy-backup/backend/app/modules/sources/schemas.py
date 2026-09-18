from uuid import UUID

from pydantic import BaseModel


class SourceRead(BaseModel):
    id: UUID
    filename: str
    status: str

