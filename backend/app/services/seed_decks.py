"""Starter decks (Physics, Math, History) so the study screen has content.

Safe to run on every startup: a deck is only created if it doesn't exist yet,
and cards are only added to decks created by this script. To add more
questions, just add lines to SAMPLE_DECKS below, then delete backend/data/brainquery.db
(or create a new deck name) and restart.
"""

from uuid import uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.card import Card
from app.models.deck import Deck
from app.models.student import Student

# (question, answer)
SAMPLE_DECKS = {
    "Physics": ("Units, motion and electricity", [
        ("What is the SI unit of electric resistance?", "Ohm (Ω)"),
        ("What is the SI unit of force?", "Newton (N)"),
        ("What is the SI unit of energy?", "Joule (J)"),
        ("What is the SI unit of power?", "Watt (W)"),
        ("What is the SI unit of electric current?", "Ampere (A)"),
        ("State Ohm's law.", "V = I × R (voltage = current × resistance)"),
        ("What is Newton's second law?", "F = m × a (force = mass × acceleration)"),
        ("What is the speed of light in a vacuum?", "≈ 299,792,458 m/s (about 3 × 10⁸ m/s)"),
        ("What is the formula for kinetic energy?", "Ek = ½ m v²"),
        ("What is the acceleration due to gravity on Earth?", "≈ 9.81 m/s²"),
    ]),
    "Math": ("Algebra, geometry and basics", [
        ("What is the Pythagorean theorem?", "a² + b² = c² (for a right triangle, c is the hypotenuse)"),
        ("What is the area of a circle?", "A = π r²"),
        ("What is the circumference of a circle?", "C = 2 π r"),
        ("What is the quadratic formula?", "x = (−b ± √(b² − 4ac)) / 2a"),
        ("What is the derivative of x²?", "2x"),
        ("What is the value of π to two decimal places?", "3.14"),
        ("What is the sum of the angles in a triangle?", "180°"),
        ("What is 12 × 12?", "144"),
        ("What is the square root of 169?", "13"),
        ("What is a prime number?", "A number greater than 1 that has no divisors other than 1 and itself"),
    ]),
    "History": ("World and Kazakhstan history", [
        ("In which year did World War II end?", "1945"),
        ("Who was the first President of the United States?", "George Washington"),
        ("In which year did the French Revolution begin?", "1789"),
        ("Which ancient civilization built the pyramids of Giza?", "Ancient Egypt"),
        ("In which year did Kazakhstan declare independence?", "1991 (December 16)"),
        ("Who was the first President of Kazakhstan?", "Nursultan Nazarbayev"),
        ("In which year did the Berlin Wall fall?", "1989"),
        ("Which empire was ruled by Genghis Khan?", "The Mongol Empire"),
        ("Who discovered America in 1492 (for Europe)?", "Christopher Columbus"),
        ("What was the Silk Road?", "An ancient network of trade routes connecting East Asia with the Mediterranean"),
    ]),
}


def seed_decks(db: Session) -> None:
    student = db.scalar(select(Student).order_by(Student.id).limit(1))
    if student is None:
        student = Student(id=str(uuid4()), first_name="Dinmukhamed", last_name="Student", nickname="Dinmukhamed")
        db.add(student)
        db.flush()

    existing = set(db.scalars(select(Deck.deck_name).where(Deck.student_id == student.id)))
    for name, (description, cards) in SAMPLE_DECKS.items():
        if name in existing:
            continue
        deck = Deck(id=str(uuid4()), student_id=student.id, deck_name=name, description=description)
        db.add(deck)
        db.flush()
        db.add_all(Card(id=str(uuid4()), deck_id=deck.id, front=q, back=a) for q, a in cards)
    db.commit()