# BrainQuery

A simple local website with an HTML, CSS, and vanilla JavaScript frontend and a Python backend.

## Run

Install Python 3.10 or newer, then open PowerShell in this project folder:

```powershell
python backend/server.py
```

Open **http://localhost:8000**. Press **Ctrl+C** to stop.

If Windows does not recognize `python`, use `py backend/server.py`.
If port 8000 is busy, run `python backend/server.py --port 8001` and open http://localhost:8001.

Python serves both the website and the API. No Docker, Node.js, npm, pip installation, database server, or build step is needed. Open the website through the server rather than double-clicking index.html.

## Project files

- `frontend/index.html` — HTML entry point and CSS links.
- `frontend/src/main.js` — browser navigation and page rendering.
- `frontend/src/features/` — Home, Progress, and Groups pages.
- `frontend/src/styles/` — shared CSS.
- `frontend/public/` — images and favicon.
- `backend/server.py` — Python web server and group API.
- `backend/data/groups.json` — created when you save your first group.
- `backend/data/study.json` — saved daily study activity, created on your first review or manual log.
- `backend/test_server.py` — API and static file tests.
- `legacy-backup/` — preserved files from the previous setup; unused by this app.

## Current features

Home supports notes, file selection/removal, profile and notification dialogs, and a sample flashcard. Reveal its answer and choose **Mark as learned** to record a review. AI generation and live study remain labeled previews. Decks and Study Session are placeholders.

Progress (`/progress`) shows a GitHub-style daily activity calendar, yearly totals, active days, and current/longest streaks. Select a square to see its date and card count. Colors represent 0, 1–9, 10–24, 25–49, and 50+ cards; the darkest square means 50 or more. Log offline study by date and count. Counts represent completed card reviews, so reviewing a card again can count again. Home uses the same saved history. Your calendar starts empty and persists across restarts.

Groups supports loading, searching, filtering, creating groups/classes, and looking up invitation codes. Try CLASS101 or PYTHON101. New groups persist in the local JSON file across restarts. This is a single-user learning project; accounts, shared membership, and uploads are not implemented.

## Test

```powershell
python -m unittest discover -s backend -p "test_*.py" -v
```

Tests use temporary data and do not modify your saved groups or study history.
