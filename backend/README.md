# Backend

The backend now uses FastAPI, SQLAlchemy, and a layered `app/` package. The browser-facing routes are unchanged, so the existing frontend continues to work.

From the project root, run `python backend/server.py` and open http://localhost:8000.

Install dependencies once with `pip install -e "./backend[dev]"`. Without `DATABASE_URL`, the app uses a local SQLite file in `backend/data/`; this makes the first run simple. Existing `study.json` history is imported into that database on first startup.

For PostgreSQL, run `docker compose -f infra/docker-compose.yml up -d`, then set this PowerShell environment variable before launching the backend:

```text
$env:DATABASE_URL="postgresql+psycopg://brainquery_user:your-password@localhost:5432/brainquery"
```

The server binds to the local computer at http://localhost:8000 and exposes these endpoints:

| Method | Path | Purpose |
| --- | --- | --- |
| GET | /api/health | Server status |
| GET | /api/groups | List saved and sample groups |
| POST | /api/groups | Create a group with name, subject, optional description, and is_class |
| POST | /api/groups/join | Look up a group using its code |
| GET | /api/study | Daily card counts and the server's local date |
| POST | /api/study | Record reviews with date (YYYY-MM-DD), count (1–10000), and a unique id |

The code is organized as follows: `api/` accepts HTTP requests, `schemas/` validates data, `services/` owns business rules, `models/` defines database tables, and `db/` holds database setup. `alembic/` is reserved for reviewed production migrations.

All local groups are available to the single local user. The join endpoint validates a code and returns a group; it does not manage separate user accounts. Repeating a study request with the same id and data is safe and does not count twice.
