"""REST API for the Student → Deck → Card → Rating data model."""

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_db
from app.schemas.learning import CardCreate, CardRead, CardUpdate, DeckCreate, DeckRead, RatingCreate, RatingRead, StudentCreate, StudentRead
from app.services import learning as learning_service

router = APIRouter(tags=["flashcards"])


def _not_found(error: LookupError) -> HTTPException:
    return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(error))


@router.get("/students", response_model=list[StudentRead])
def list_students(db: Session = Depends(get_db)) -> list[StudentRead]:
    return learning_service.list_students(db)


@router.post("/students", response_model=StudentRead, status_code=status.HTTP_201_CREATED)
def create_student(payload: StudentCreate, db: Session = Depends(get_db)) -> StudentRead:
    return learning_service.create_student(db, payload)


@router.get("/students/{student_id}", response_model=StudentRead)
def get_student(student_id: str, db: Session = Depends(get_db)) -> StudentRead:
    try:
        return learning_service.get_student(db, student_id)
    except LookupError as error:
        raise _not_found(error) from error


@router.get("/decks", response_model=list[DeckRead])
def list_decks(student_id: str | None = Query(default=None), db: Session = Depends(get_db)) -> list[DeckRead]:
    return learning_service.list_decks(db, student_id)


@router.post("/decks", response_model=DeckRead, status_code=status.HTTP_201_CREATED)
def create_deck(payload: DeckCreate, db: Session = Depends(get_db)) -> DeckRead:
    try:
        return learning_service.create_deck(db, payload)
    except LookupError as error:
        raise _not_found(error) from error


@router.get("/decks/{deck_id}", response_model=DeckRead)
def get_deck(deck_id: str, db: Session = Depends(get_db)) -> DeckRead:
    try:
        return learning_service.get_deck(db, deck_id)
    except LookupError as error:
        raise _not_found(error) from error


@router.get("/cards", response_model=list[CardRead])
def list_cards(deck_id: str | None = Query(default=None), db: Session = Depends(get_db)) -> list[CardRead]:
    return learning_service.list_cards(db, deck_id)


@router.post("/cards", response_model=CardRead, status_code=status.HTTP_201_CREATED)
def create_card(payload: CardCreate, db: Session = Depends(get_db)) -> CardRead:
    try:
        return learning_service.create_card(db, payload)
    except LookupError as error:
        raise _not_found(error) from error


@router.get("/cards/{card_id}", response_model=CardRead)
def get_card(card_id: str, db: Session = Depends(get_db)) -> CardRead:
    try:
        return learning_service.get_card(db, card_id)
    except LookupError as error:
        raise _not_found(error) from error


@router.put("/cards/{card_id}", response_model=CardRead)
def update_card(card_id: str, payload: CardUpdate, db: Session = Depends(get_db)) -> CardRead:
    try:
        return learning_service.update_card(db, card_id, payload)
    except LookupError as error:
        raise _not_found(error) from error


@router.delete("/cards/{card_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_card(card_id: str, db: Session = Depends(get_db)) -> Response:
    try:
        learning_service.delete_card(db, card_id)
    except LookupError as error:
        raise _not_found(error) from error
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/cards/{card_id}/ratings", response_model=list[RatingRead])
def list_ratings(card_id: str, db: Session = Depends(get_db)) -> list[RatingRead]:
    try:
        return learning_service.list_ratings(db, card_id)
    except LookupError as error:
        raise _not_found(error) from error


@router.post("/ratings", response_model=RatingRead, status_code=status.HTTP_201_CREATED)
def create_rating(payload: RatingCreate, db: Session = Depends(get_db)) -> RatingRead:
    try:
        return learning_service.create_rating(db, payload)
    except LookupError as error:
        raise _not_found(error) from error
