"""Local study history, stored separately from groups."""
import json
import re
import threading
from datetime import date
from pathlib import Path


class StudyStore:
    def __init__(self, path):
        self.path = Path(path)
        self.lock = threading.Lock()

    def _read(self):
        return json.loads(self.path.read_text(encoding="utf-8")) if self.path.exists() else []

    @staticmethod
    def _summary(events):
        days = {}
        for event in events:
            days[event["date"]] = days.get(event["date"], 0) + event["count"]
        return {"days": days, "today": date.today().isoformat()}

    def summary(self):
        with self.lock:
            return self._summary(self._read())

    def record(self, payload):
        count = payload.get("count")
        day = payload.get("date")
        event_id = payload.get("id")
        if type(count) is not int or not 1 <= count <= 10000:
            raise ValueError("Enter a whole number of cards between 1 and 10,000.")
        if not isinstance(day, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", day):
            raise ValueError("Choose a valid study date.")
        if not date(2000, 1, 1) <= date.fromisoformat(day) <= date.today():
            raise ValueError("Study date must be between January 1, 2000 and today.")
        if not isinstance(event_id, str) or not re.fullmatch(r"[a-zA-Z0-9-]{8,64}", event_id):
            raise ValueError("A valid study event ID is required.")
        event = {"id": event_id, "date": day, "count": count}
        with self.lock:
            events = self._read()
            previous = next((item for item in events if item["id"] == event_id), None)
            if previous:
                if previous != event:
                    raise ValueError("This study event was already saved with different details.")
            else:
                events.append(event)
                self.path.parent.mkdir(parents=True, exist_ok=True)
                temporary = self.path.with_suffix(".tmp")
                temporary.write_text(json.dumps(events, indent=2), encoding="utf-8")
                temporary.replace(self.path)
            return self._summary(events)
