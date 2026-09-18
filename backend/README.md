# Backend

Uses Python 3.10+ and its standard library only.

From the project root, run `python backend/server.py`.

The server binds to the local computer at http://localhost:8000 and serves the frontend and these endpoints:

| Method | Path | Purpose |
| --- | --- | --- |
| GET | /api/health | Server status |
| GET | /api/groups | List saved and sample groups |
| POST | /api/groups | Create a group with name, subject, optional description, and is_class |
| POST | /api/groups/join | Look up a group using its code |
| GET | /api/study | Daily card counts and the server's local date |
| POST | /api/study | Record reviews with date (YYYY-MM-DD), count (1–10000), and a unique id |

Group data is saved to backend/data/groups.json, relative to the script location. All local groups are available to the single local user. The join endpoint validates a code and returns a group; it does not manage separate user accounts.

This server is for local development and learning. Home's AI generation and live study dialogs are previews.

Study events are saved in backend/data/study.json. Repeating a request with the same id and data is safe and does not count twice. Future dates and invalid counts are rejected. No sample study activity is added to your history.
