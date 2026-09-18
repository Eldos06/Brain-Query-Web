from uuid import UUID, uuid4

from fastapi import APIRouter, status

from app.modules.groups.schemas import GroupCreate, GroupRead, JoinGroup

router = APIRouter()

SAMPLE_GROUPS = [
    GroupRead(id=uuid4(), name="Computer Architecture — 9B", subject="Computing", type="Class", owner="Mr. Alimov", member_count=24, shared_deck_count=8, progress=72, activity="Flashcard review · Today, 16:00"),
    GroupRead(id=uuid4(), name="History of Kazakhstan", subject="History", type="Class", owner="Ms. Zhasmina", member_count=18, shared_deck_count=12, progress=64, activity="New deck shared 2 hours ago"),
    GroupRead(id=uuid4(), name="Python Backend Study", subject="Programming", type="Study Group", owner="Eldos", member_count=6, shared_deck_count=5, activity="Study together · Tomorrow, 19:00"),
]


@router.get("", response_model=list[GroupRead])
async def list_groups() -> list[GroupRead]:
    return SAMPLE_GROUPS


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_group(payload: GroupCreate) -> dict[str, str | UUID]:
    return {"id": uuid4(), "name": payload.name, "status": "created"}


@router.post("/join")
async def join_group(payload: JoinGroup) -> dict[str, str]:
    return {"status": "joined", "code": payload.code.upper()}

