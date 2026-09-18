from app.common.permissions import Role


def can_manage_group(*, actor_id: str, owner_id: str, role: Role) -> bool:
    return actor_id == owner_id or role in {Role.TEACHER, Role.ADMIN}

