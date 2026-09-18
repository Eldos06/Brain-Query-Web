# Permission model

Students can manage their own decks, join invited classes, create study groups, and access resources shared with their memberships. Group owners can manage their study groups. Teachers can manage their classes, members, assignments, and content approvals. Administrators handle platform-level moderation.

Every query for private sources, decks, or group content must include the current user in its authorization decision. Object storage keys must never be exposed as public URLs; serve time-limited signed URLs after permission checks.

