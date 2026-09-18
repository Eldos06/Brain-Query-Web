from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.groups.models import Group


class GroupRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def list(self) -> list[Group]:
        result = await self.session.scalars(select(Group).order_by(Group.name))
        return list(result)

    async def add(self, group: Group) -> Group:
        self.session.add(group)
        await self.session.flush()
        return group

