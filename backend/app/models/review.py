from datetime import date

from sqlalchemy import Date, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class StudyReview(Base):
    __tablename__ = "study_reviews"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    reviewed_on: Mapped[date] = mapped_column(Date, index=True, nullable=False)
    count: Mapped[int] = mapped_column(Integer, nullable=False)
