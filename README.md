# BrainQuery

A local learning website with a vanilla JavaScript frontend and a FastAPI + SQLAlchemy backend.

## Run

Install Python 3.10 or newer and backend dependencies, then open PowerShell in this project folder:

```powershell
pip install -e "./backend[dev]"
python backend/server.py
```

Open **http://localhost:8000**. Press **Ctrl+C** to stop.

If Windows does not recognize `python`, use `py backend/server.py`.
If port 8000 is busy, the launcher automatically uses the next free port and prints its address. You can also choose one explicitly, for example `python backend/server.py --port 8001`.

Python serves both the website and the API. The default local database is SQLite, so Docker is optional. To use PostgreSQL instead, see `backend/README.md` and run `docker compose -f infra/docker-compose.yml up -d`.

## Project files

Brain-Query-Web/
├─ frontend/                    user interface and interactions
│  └─ src/
│     ├─ main.js                page navigation
│     └─ features/
│        ├─ cards/              card creation and editing form
│        ├─ decks/              list of decks and cards
│        └─ study/               study mode
├─ backend/                     server and data handling
│  └─ app/
│     ├─ api/routers/            API endpoints
│     ├─ schemas/                data validation
│     └─ services/               card creation, editing, and deletion
├─ infra/                       environment configuration
└─ legacy-backup/                older files not used by the current app

- `frontend/index.html` — HTML entry point and CSS links.
- `frontend/src/main.js` — browser navigation and page rendering.
- `frontend/src/features/` — Home, Decks, Cards, Study, Progress, and Groups pages.
- `frontend/src/styles/` — shared CSS.
- `frontend/public/` — images and favicon.
- `backend/app/` — FastAPI routes, schemas, business services, and SQLAlchemy models.
- `backend/server.py` — compatibility launcher for the FastAPI application.
- `backend/pyproject.toml` — backend dependencies and project metadata.
- `infra/docker-compose.yml` — optional PostgreSQL service.
- `backend/tests/` — API and static-file integration tests.
- `legacy-backup/` — preserved files from the previous setup; unused by this app.

## Current features

Home supports notes, file selection/removal, profile and notification dialogs, and a sample flashcard. Reveal its answer and choose **Mark as learned** to record a review. AI generation remains a preview. **My Decks** lists saved decks and cards; create cards, edit their front/back, move them to another deck, or delete them. New cards and decks are saved through the API in the local database. **Study Session** uses saved cards and links to card creation when a deck is empty.

Progress (`/progress`) shows a GitHub-style daily activity calendar, yearly totals, active days, and current/longest streaks. Select a square to see its date and card count. Colors represent 0, 1–9, 10–24, 25–49, and 50+ cards; the darkest square means 50 or more. Log offline study by date and count. Counts represent completed card reviews, so reviewing a card again can count again. Home uses the same saved history. Your calendar starts empty and persists across restarts.

Groups supports loading, searching, filtering, creating groups/classes, and looking up invitation codes. Try CLASS101 or PYTHON101. New groups persist in the local JSON file across restarts. This is a single-user learning project; accounts, shared membership, and uploads are not implemented.

## Test

```powershell
python -m unittest discover -s backend/tests -p "test_*.py" -v
```

Tests use a temporary SQLite database and do not modify saved data.
