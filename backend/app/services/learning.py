"""Business operations for the Student → Deck → Card → Rating hierarchy."""

from uuid import uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.card import Card
from app.models.deck import Deck
from app.models.rating import Rating
from app.models.student import Student
from app.schemas.learning import CardCreate, CardUpdate, DeckCreate, RatingCreate, StudentCreate


def _required(entity, message: str):
    if entity is None:
        raise LookupError(message)
    return entity


def list_students(db: Session) -> list[Student]:
    return list(db.scalars(select(Student).order_by(Student.last_name, Student.first_name)))


def get_student(db: Session, student_id: str) -> Student:
    return _required(db.get(Student, student_id), "Student not found.")


def create_student(db: Session, payload: StudentCreate) -> Student:
    student = Student(id=str(uuid4()), **payload.model_dump())
    db.add(student)
    db.commit()
    db.refresh(student)
    return student


def list_decks(db: Session, student_id: str | None = None) -> list[Deck]:
    query = select(Deck).order_by(Deck.deck_name)
    if student_id:
        query = query.where(Deck.student_id == student_id)
    return list(db.scalars(query))


def get_deck(db: Session, deck_id: str) -> Deck:
    return _required(db.get(Deck, deck_id), "Deck not found.")


def create_deck(db: Session, payload: DeckCreate) -> Deck:
    get_student(db, payload.student_id)
    deck = Deck(id=str(uuid4()), **payload.model_dump())
    db.add(deck)
    db.commit()
    db.refresh(deck)
    return deck


def list_cards(db: Session, deck_id: str | None = None) -> list[Card]:
    query = select(Card).order_by(Card.id)
    if deck_id:
        query = query.where(Card.deck_id == deck_id)
    return list(db.scalars(query))


def get_card(db: Session, card_id: str) -> Card:
    return _required(db.get(Card, card_id), "Card not found.")


def create_card(db: Session, payload: CardCreate) -> Card:
    get_deck(db, payload.deck_id)
    card = Card(id=str(uuid4()), **payload.model_dump())
    db.add(card)
    db.commit()
    db.refresh(card)
    return card


def update_card(db: Session, card_id: str, payload: CardUpdate) -> Card:
    card = get_card(db, card_id)
    get_deck(db, payload.deck_id)
    card.deck_id = payload.deck_id
    card.front = payload.front
    card.back = payload.back
    db.commit()
    db.refresh(card)
    return card


def delete_card(db: Session, card_id: str) -> None:
    card = get_card(db, card_id)
    db.delete(card)
    db.commit()


def list_ratings(db: Session, card_id: str) -> list[Rating]:
    get_card(db, card_id)
    return list(db.scalars(select(Rating).where(Rating.card_id == card_id).order_by(Rating.id)))


def create_rating(db: Session, payload: RatingCreate) -> Rating:
    get_card(db, payload.card_id)
    rating = Rating(id=str(uuid4()), **payload.model_dump())
    db.add(rating)
    db.commit()
    db.refresh(rating)
    return rating
