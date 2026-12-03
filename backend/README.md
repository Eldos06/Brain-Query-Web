# Backend

The backend now uses FastAPI, SQLAlchemy, and a layered `app/` package. The browser-facing routes are unchanged, so the existing frontend continues to work.

From the project root, run `python backend/server.py` and open http://localhost:8000.

Install dependencies once with `pip install -e "./backend[dev]"`. Without `DATABASE_URL`, the app uses a local SQLite file in `backend/data/`; this makes the first run simple. Existing `study.json` history is imported into that database on first startup.

For PostgreSQL, run `docker compose -f infra/docker-compose.yml up -d`, then set this PowerShell environment variable before launching the backend:

```text
$env:DATABASE_URL="postgresql+psycopg://brainquery_user:your-password@localhost:5432/brainquery"
```

To enable the home page Gemini chat, create a key in [Google AI Studio](https://aistudio.google.com/app/apikey), then set it in the server's environment before starting the app. In PowerShell, use `$env:GEMINI_API_KEY="your-key"`. The key stays on the backend and is never sent to the browser. The default model is `gemini-3.8-flash`; set `GEMINI_MODEL` to change it.

Some Google AI Studio projects do not have Gemini free tier access. If Google returns that restriction, billing must be enabled for the project before its API key can generate replies.

The server binds to the local computer at http://localhost:8000 and exposes these endpoints:

| Method | Path | Purpose |
| --- | --- | --- |
| GET | /api/health | Server status |
| POST | /api/chat | Send a conversation to Gemini and return a study focused reply |
| GET | /api/groups | List saved and sample groups |
| POST | /api/groups | Create a group with name, subject, optional description, and is_class |
| POST | /api/groups/join | Look up a group using its code |
| GET | /api/study | Daily card counts and the server's local date |
| POST | /api/study | Record reviews with date (YYYY-MM-DD), count (1–10000), and a unique id |
| GET / POST | /api/students | List or create students |
| GET | /api/students/{student_id} | Read one student |
| GET / POST | /api/decks | List decks (optional `?student_id=`) or create a deck |
| GET | /api/decks/{deck_id} | Read one deck |
| GET / POST | /api/cards | List cards (optional `?deck_id=`) or create a card |
| GET | /api/cards/{card_id} | Read one card |
| PUT | /api/cards/{card_id} | Update a card's deck, front, and back |
| DELETE | /api/cards/{card_id} | Delete a card and its rating history |
| GET | /api/cards/{card_id}/ratings | Read a card's rating history |
| POST | /api/ratings | Save `HARD`, `NORMAL`, or `EASY` for a card |

The code is organized as follows: `api/` accepts HTTP requests, `schemas/` validates data, `services/` owns business rules, `models/` defines database tables, and `db/` holds database setup. `alembic/` is reserved for reviewed production migrations.

The flashcard data model follows the ER diagram: `Student 1 → N Deck`, `Deck 1 → N Card`, and `Card 1 → N Rating`. Ratings are restricted to `HARD`, `NORMAL`, and `EASY`; a rating represents how well the user remembered a card.

All local groups are available to the single local user. The join endpoint validates a code and returns a group; it does not manage separate user accounts. Repeating a study request with the same id and data is safe and does not count twice.
