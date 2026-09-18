export function canManageGroup(group, user) {
  return group.ownerId === user.id || user.role === "teacher";
}

