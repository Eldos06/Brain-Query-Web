from uuid import UUID

from pydantic import BaseModel, Field


class GroupCreate(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    subject: str = Field(min_length=2, max_length=120)
    description: str = Field(default="", max_length=1000)
    maximum_members: int = Field(default=20, ge=2, le=500)
    is_private: bool = True
    is_class: bool = False


class GroupRead(BaseModel):
    id: UUID
    name: str
    subject: str
    type: str
    owner: str
    member_count: int
    shared_deck_count: int
    progress: int | None = None
    activity: str


class JoinGroup(BaseModel):
    code: str = Field(pattern=r"^[A-Za-z0-9-]{4,32}$")

