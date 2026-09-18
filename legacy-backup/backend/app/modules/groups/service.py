from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.groups.models import Group
from app.modules.groups.repository import GroupRepository
from app.modules.groups.schemas import GroupCreate


class GroupService:
    def __init__(self, session: AsyncSession) -> None:
        self.repository = GroupRepository(session)

    async def create(self, payload: GroupCreate, owner_id: UUID) -> Group:
        group = Group(
            name=payload.name,
            subject=payload.subject,
            owner_id=owner_id,
            is_class=payload.is_class,
            is_private=payload.is_private,
        )
        return await self.repository.add(group)

