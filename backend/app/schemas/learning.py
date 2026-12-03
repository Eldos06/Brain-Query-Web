"""Request and response schemas for students, decks, cards, and ratings."""

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.rating import RatingLevel


class ReadModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class StudentCreate(BaseModel):
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    nickname: str | None = Field(default=None, max_length=100)

    @field_validator("first_name", "last_name", "nickname")
    @classmethod
    def trim_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        if not value:
            raise ValueError("This field cannot be empty.")
        return value


class StudentRead(ReadModel):
    id: str
    first_name: str
    last_name: str
    nickname: str | None


class DeckCreate(BaseModel):
    student_id: str = Field(min_length=1, max_length=36)
    deck_name: str = Field(min_length=1, max_length=160)
    description: str = Field(default="", max_length=10_000)

    @field_validator("deck_name", "description")
    @classmethod
    def trim_text(cls, value: str) -> str:
        return value.strip()


class DeckRead(ReadModel):
    id: str
    student_id: str
    deck_name: str
    description: str


class CardCreate(BaseModel):
    deck_id: str = Field(min_length=1, max_length=36)
    front: str = Field(min_length=1, max_length=20_000)
    back: str = Field(min_length=1, max_length=20_000)

    @field_validator("front", "back")
    @classmethod
    def trim_card_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Card text cannot be empty.")
        return value


class CardUpdate(CardCreate):
    """Complete replacement for the editable fields on a card."""


class CardRead(ReadModel):
    id: str
    deck_id: str
    front: str
    back: str


class RatingCreate(BaseModel):
    card_id: str = Field(min_length=1, max_length=36)
    rating: RatingLevel
    rating_description: str = Field(default="", max_length=10_000)

    @field_validator("rating_description")
    @classmethod
    def trim_text(cls, value: str) -> str:
        return value.strip()


class RatingRead(ReadModel):
    id: str
    card_id: str
    rating: RatingLevel
    rating_description: str
