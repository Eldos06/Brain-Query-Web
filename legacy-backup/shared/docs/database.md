# Database boundaries

- `users` owns identities and profiles.
- `groups` owns classes, study groups, memberships, invitations, and roles.
- `decks` owns decks, cards, folders, and sharing records.
- `sources` owns uploaded-file metadata and extracted text references.
- `generation` owns jobs, generated candidates, and review status.
- `study` owns attempts, scheduling state, and progress events.

Repositories are the only layer that should issue application SQL. Services coordinate transactions and domain rules.

