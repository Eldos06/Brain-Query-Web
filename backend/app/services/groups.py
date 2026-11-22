from uuid import uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.group import Group
from app.schemas.groups import GroupCreate

SAMPLE_GROUPS = (
    {"id": "demo-class", "name": "Computer Architecture — 9B", "subject": "Computing", "description": "", "group_type": "Class", "owner": "Mr. Alimov", "member_count": 24, "shared_deck_count": 8, "progress": 72, "activity": "Sample class", "code": "CLASS101"},
    {"id": "demo-group", "name": "Python Study Group", "subject": "Programming", "description": "", "group_type": "Study Group", "owner": "Dinmukhamed", "member_count": 6, "shared_deck_count": 5, "progress": None, "activity": "Sample study group", "code": "PYTHON101"},
)


def seed_groups(db: Session) -> None:
    if db.scalar(select(Group.id).limit(1)) is None:
        db.add_all(Group(**item) for item in SAMPLE_GROUPS)
        db.commit()


def list_groups(db: Session) -> list[Group]:
    return list(db.scalars(select(Group).where(Group.is_active).order_by(Group.name)))


def create_group(db: Session, payload: GroupCreate) -> Group:
    group = Group(id=str(uuid4()), name=payload.name, subject=payload.subject, description=payload.description, group_type="Class" if payload.is_class else "Study Group", owner="Dinmukhamed", member_count=1, shared_deck_count=0, progress=None, activity="Created locally", code=uuid4().hex[:8].upper())
    db.add(group)
    db.commit()
    db.refresh(group)
    return group


def find_by_code(db: Session, code: str) -> Group | None:
    return db.scalar(select(Group).where(Group.code == code, Group.is_active))
