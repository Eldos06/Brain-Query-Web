"""HTTP integration tests using only the Python standard library."""

import json
import re
import tempfile
import threading
import unittest
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urljoin
from urllib.request import Request, urlopen

from server import GroupStore, make_server
from study import StudyStore


class ServerTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.data_file = Path(self.temp.name) / "groups.json"
        self.server = make_server(port=0, data_file=self.data_file)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.base = f"http://127.0.0.1:{self.server.server_port}"

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join()
        self.temp.cleanup()

    def request(self, path, payload=None):
        data = json.dumps(payload).encode() if payload is not None else None
        request = Request(self.base + path, data=data, headers={"Content-Type": "application/json"})
        try:
            response = urlopen(request, timeout=5)
        except HTTPError as error:
            response = error
        with response:
            return response.status, response.headers, response.read()

    def test_pages_and_browser_module_graph(self):
        for path in ["/", "/dashboard", "/groups", "/decks", "/progress", "/study"]:
            status, headers, body = self.request(path)
            self.assertEqual(status, 200)
            self.assertIn("text/html", headers["Content-Type"])
            self.assertIn(b"/src/main.js", body)
        html = body.decode()
        for path in re.findall(r'(?:href|src)="(/[^\"]+)"', html):
            self.assertEqual(self.request(path)[0], 200, path)
        pending = ["/src/main.js"]
        visited = set()
        while pending:
            path = pending.pop()
            if path in visited:
                continue
            visited.add(path)
            status, headers, body = self.request(path)
            self.assertEqual(status, 200, path)
            self.assertIn("javascript", headers["Content-Type"])
            source = body.decode()
            self.assertNotIn("import.meta.env", source)
            for dependency in re.findall(r'from\s+[\"\x27]([^\"\x27]+)', source):
                self.assertTrue(dependency.startswith("."), dependency)
                self.assertTrue(dependency.endswith(".js"), dependency)
                pending.append(urljoin(path, dependency))
        self.assertGreaterEqual(len(visited), 5)
        self.assertEqual(self.request("/images/figma/book.png")[0], 200)

    def test_group_creation_persistence_and_code_lookup(self):
        status, _, body = self.request("/api/groups", {"name": "New class", "subject": "Math", "is_class": True})
        self.assertEqual(status, 201)
        group = json.loads(body)
        self.assertEqual(group["type"], "Class")
        self.assertIn(group, GroupStore(self.data_file).list())
        self.assertIn(group, json.loads(self.request("/api/groups")[2]))
        status, _, body = self.request("/api/groups/join", {"code": group["code"].lower()})
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(body)["id"], group["id"])
        self.assertEqual(self.request("/api/groups/join", {"code": "MISSING-CODE"})[0], 404)

    def test_invalid_requests_and_private_files(self):
        self.assertEqual(self.request("/api/groups", {"name": "x", "subject": "Math"})[0], 400)
        self.assertEqual(self.request("/api/groups", ["wrong body type"])[0], 400)
        self.assertEqual(self.request("/api/unknown")[0], 404)
        for path in ["/backend/server.py", "/.env", "/src/../../backend/server.py", "/missing.js"]:
            self.assertEqual(self.request(path)[0], 404, path)
        self.assertEqual(json.loads(self.request("/api/health")[2])["status"], "ok")

    def test_study_history_accumulates_and_deduplicates_retries(self):
        self.assertEqual(json.loads(self.request("/api/study")[2])["days"], {})
        event = {"id": "test-event-0001", "date": "2001-02-03", "count": 25}
        self.assertEqual(self.request("/api/study", event)[0], 200)
        self.assertEqual(self.request("/api/study", event)[0], 200)
        second = {**event, "id": "test-event-0002", "count": 30}
        self.assertEqual(self.request("/api/study", second)[0], 200)
        days = StudyStore(self.data_file.with_name("study.json")).summary()["days"]
        self.assertEqual(days, {"2001-02-03": 55})
        self.assertEqual(self.request("/api/study", {**event, "count": 1})[0], 400)

    def test_study_validation(self):
        event = {"id": "test-event-valid", "date": "2001-02-03", "count": 1}
        for changes in [{"count": 0}, {"count": True}, {"count": 1.5}, {"date": "9999-12-31"}, {"date": "2025-02-30"}, {"id": ""}]:
            self.assertEqual(self.request("/api/study", {**event, **changes})[0], 400)
        self.assertEqual(json.loads(self.request("/api/study")[2])["days"], {})


if __name__ == "__main__":
    unittest.main()
