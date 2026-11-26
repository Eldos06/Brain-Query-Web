"""Card rating history table from the flashcard ER diagram."""

from enum import Enum as PythonEnum
from typing import TYPE_CHECKING

from sqlalchemy import Enum, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.card import Card


class RatingLevel(str, PythonEnum):
    """How confidently the student recalled a card."""

    HARD = "HARD"
    NORMAL = "NORMAL"
    EASY = "EASY"


class Rating(Base):
    __tablename__ = "ratings"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    card_id: Mapped[str] = mapped_column(ForeignKey("cards.id", ondelete="CASCADE"), index=True, nullable=False)
    rating: Mapped[RatingLevel] = mapped_column(Enum(RatingLevel, name="rating_level"), nullable=False)
    rating_description: Mapped[str] = mapped_column(Text, default="", nullable=False)

    card: Mapped["Card"] = relationship(back_populates="ratings")
