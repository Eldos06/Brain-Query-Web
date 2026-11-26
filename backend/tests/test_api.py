"""FastAPI integration tests with an isolated temporary SQLite database."""

import os
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
TEMPORARY_DIRECTORY = tempfile.TemporaryDirectory()
os.environ["DATABASE_URL"] = f"sqlite:///{Path(TEMPORARY_DIRECTORY.name, 'test.db').as_posix()}"
os.environ["BRAINQUERY_DATA_DIR"] = TEMPORARY_DIRECTORY.name

from fastapi.testclient import TestClient  # noqa: E402
from app.db.session import engine  # noqa: E402
from app.main import app  # noqa: E402


class ApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client_context = TestClient(app)
        cls.client = cls.client_context.__enter__()

    @classmethod
    def tearDownClass(cls):
        cls.client_context.__exit__(None, None, None)
        engine.dispose()
        TEMPORARY_DIRECTORY.cleanup()

    def test_pages_and_static_assets(self):
        for path in ["/", "/dashboard", "/groups", "/decks", "/progress", "/study"]:
            response = self.client.get(path)
            self.assertEqual(response.status_code, 200, path)
            self.assertIn("/src/main.js", response.text)
        self.assertEqual(self.client.get("/src/main.js").status_code, 200)
        self.assertEqual(self.client.get("/images/figma/book.png").status_code, 200)

    def test_group_contract_and_code_lookup(self):
        response = self.client.post("/api/groups", json={"name": "New class", "subject": "Math", "is_class": True})
        self.assertEqual(response.status_code, 201)
        group = response.json()
        self.assertEqual(group["type"], "Class")
        self.assertIn(group, self.client.get("/api/groups").json())
        joined = self.client.post("/api/groups/join", json={"code": group["code"].lower()})
        self.assertEqual(joined.status_code, 200)
        self.assertEqual(joined.json()["id"], group["id"])
        self.assertEqual(self.client.post("/api/groups/join", json={"code": "MISSING-CODE"}).status_code, 404)

    def test_study_events_are_idempotent(self):
        event = {"id": "test-event-0001", "date": "2001-02-03", "count": 25}
        self.assertEqual(self.client.post("/api/study", json=event).status_code, 200)
        self.assertEqual(self.client.post("/api/study", json=event).status_code, 200)
        self.assertEqual(self.client.get("/api/study").json()["days"]["2001-02-03"], 25)
        self.assertEqual(self.client.post("/api/study", json={**event, "count": 1}).status_code, 400)

    def test_student_deck_card_and_rating_hierarchy(self):
        student = self.client.post("/api/students", json={"first_name": "Aidar", "last_name": "Nurbol", "nickname": "aidar"})
        self.assertEqual(student.status_code, 201)

        deck = self.client.post("/api/decks", json={"student_id": student.json()["id"], "deck_name": "Python basics"})
        self.assertEqual(deck.status_code, 201)

        card = self.client.post("/api/cards", json={"deck_id": deck.json()["id"], "front": "What is a list?", "back": "An ordered collection."})
        self.assertEqual(card.status_code, 201)

        rating = self.client.post("/api/ratings", json={"card_id": card.json()["id"], "rating": "EASY"})
        self.assertEqual(rating.status_code, 201)
        self.assertEqual(rating.json()["rating"], "EASY")
        self.assertEqual(self.client.get(f"/api/cards/{card.json()['id']}/ratings").json()[0]["id"], rating.json()["id"])
        self.assertEqual(self.client.post("/api/ratings", json={"card_id": card.json()["id"], "rating": "MEDIUM"}).status_code, 400)
        self.assertEqual(self.client.post("/api/cards", json={"deck_id": "missing", "front": "x", "back": "y"}).status_code, 404)

    def test_invalid_requests_return_frontend_friendly_errors(self):
        response = self.client.post("/api/groups", json={"name": "x", "subject": "Math"})
        self.assertEqual(response.status_code, 400)
        self.assertIn("error", response.json())
        self.assertEqual(self.client.get("/api/unknown").status_code, 404)
        self.assertEqual(self.client.get("/backend/server.py").status_code, 404)
