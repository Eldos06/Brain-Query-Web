"""Import models here so metadata includes every table."""

from app.models.card import Card
from app.models.deck import Deck
from app.models.group import Group
from app.models.rating import Rating
from app.models.review import StudyReview
from app.models.student import Student

__all__ = ["Card", "Deck", "Group", "Rating", "Student", "StudyReview"]
