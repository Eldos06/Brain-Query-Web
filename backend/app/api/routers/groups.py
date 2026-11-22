from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_db
from app.schemas.groups import GroupCreate, GroupJoin, GroupRead
from app.services import groups as group_service

router = APIRouter(prefix="/groups", tags=["groups"])


@router.get("", response_model=list[GroupRead])
def list_groups(db: Session = Depends(get_db)) -> list[GroupRead]:
    return group_service.list_groups(db)


@router.post("", response_model=GroupRead, status_code=status.HTTP_201_CREATED)
def create_group(payload: GroupCreate, db: Session = Depends(get_db)) -> GroupRead:
    return group_service.create_group(db, payload)


@router.post("/join")
def join_group(payload: GroupJoin, db: Session = Depends(get_db)) -> dict[str, str]:
    group = group_service.find_by_code(db, payload.code)
    if group is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No group has that invitation code.")
    return {"status": "joined", "name": group.name, "id": group.id}
