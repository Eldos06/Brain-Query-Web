"""Run BrainQuery locally with: python backend/server.py (no packages required)."""

import argparse
import json
import mimetypes
import re
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit
from uuid import uuid4
from study import StudyStore

ROOT = Path(__file__).resolve().parent.parent
FRONTEND = ROOT / "frontend"
DEFAULT_DATA = Path(__file__).resolve().parent / "data" / "groups.json"
PAGES = {"/", "/dashboard", "/decks", "/progress", "/study", "/groups"}


class GroupStore:
    """Small local JSON store; writes are serialized and replace the file atomically."""

    def __init__(self, path):
        self.path = Path(path)
        self.lock = threading.Lock()

    def _read(self):
        if self.path.exists():
            return json.loads(self.path.read_text(encoding="utf-8"))
        return [
            {"id": "demo-class", "name": "Computer Architecture — 9B", "subject": "Computing",
             "type": "Class", "owner": "Mr. Alimov", "member_count": 24, "shared_deck_count": 8,
             "progress": 72, "activity": "Sample class", "code": "CLASS101"},
            {"id": "demo-group", "name": "Python Study Group", "subject": "Programming",
             "type": "Study Group", "owner": "Dinmukhamed", "member_count": 6,
             "shared_deck_count": 5, "progress": None, "activity": "Sample study group",
             "code": "PYTHON101"},
        ]

    def list(self):
        with self.lock:
            return self._read()

    def create(self, payload):
        name = payload.get("name", "")
        subject = payload.get("subject", "")
        description = payload.get("description", "")
        is_class = payload.get("is_class", False)
        if not isinstance(name, str) or not 2 <= len(name.strip()) <= 160:
            raise ValueError("Group name must be between 2 and 160 characters.")
        if not isinstance(subject, str) or not 2 <= len(subject.strip()) <= 120:
            raise ValueError("Subject must be between 2 and 120 characters.")
        if not isinstance(description, str) or len(description) > 1000:
            raise ValueError("Description must be at most 1000 characters.")
        if not isinstance(is_class, bool):
            raise ValueError("is_class must be true or false.")
        group = {
            "id": str(uuid4()), "name": name.strip(), "subject": subject.strip(),
            "description": description.strip(), "type": "Class" if is_class else "Study Group",
            "owner": "Dinmukhamed", "member_count": 1, "shared_deck_count": 0,
            "progress": None, "activity": "Created locally", "code": uuid4().hex[:8].upper(),
        }
        with self.lock:
            groups = self._read()
            groups.append(group)
            self.path.parent.mkdir(parents=True, exist_ok=True)
            temporary = self.path.with_suffix(".tmp")
            temporary.write_text(json.dumps(groups, ensure_ascii=False, indent=2), encoding="utf-8")
            temporary.replace(self.path)
        return group

    def join(self, payload):
        code = payload.get("code", "")
        if not isinstance(code, str) or not re.fullmatch(r"[A-Za-z0-9-]{4,32}", code):
            raise ValueError("Enter a valid invitation code (4–32 letters, numbers, or hyphens).")
        group = next((item for item in self.list() if item["code"] == code.upper()), None)
        if group is None:
            raise LookupError("No group has that invitation code.")
        # This is a single-user app: every locally stored group is already available.
        return {"status": "joined", "name": group["name"], "id": group["id"]}


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map,
                      ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml"}

    def __init__(self, *args, store, study, **kwargs):
        self.store = store
        self.study = study
        super().__init__(*args, directory=str(FRONTEND), **kwargs)

    def json_response(self, status, value):
        body = json.dumps(value, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def do_GET(self):
        path = unquote(urlsplit(self.path).path)
        try:
            if path == "/api/health":
                return self.json_response(200, {"status": "ok", "service": "BrainQuery"})
            if path == "/api/groups":
                return self.json_response(200, self.store.list())
            if path == "/api/study":
                return self.json_response(200, self.study.summary())
            if path.startswith("/api/"):
                return self.json_response(404, {"error": "API endpoint not found."})
            if path in PAGES:
                target = FRONTEND / "index.html"
            elif path.startswith("/src/"):
                target = FRONTEND / path.lstrip("/")
            elif path == "/favicon.svg" or path.startswith("/images/"):
                target = FRONTEND / "public" / path.lstrip("/")
            else:
                return self.send_error(404)
            target = target.resolve()
            if not target.is_relative_to(FRONTEND.resolve()) or not target.is_file():
                return self.send_error(404)
            body = target.read_bytes()
            content_type = self.extensions_map.get(target.suffix) or mimetypes.guess_type(target)[0] or "application/octet-stream"
            self.send_response(200)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-cache")
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(body)
        except (OSError, json.JSONDecodeError):
            self.json_response(500, {"error": "Could not read local data. Check the files in backend/data/."})

    def do_HEAD(self):
        self.do_GET()

    def do_POST(self):
        path = urlsplit(self.path).path
        if path not in {"/api/groups", "/api/groups/join", "/api/study"}:
            return self.json_response(404, {"error": "API endpoint not found."})
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length <= 0 or length > 65536:
                return self.json_response(400, {"error": "A JSON body smaller than 64 KB is required."})
            payload = json.loads(self.rfile.read(length))
            if not isinstance(payload, dict):
                raise ValueError("Request body must be a JSON object.")
            if path == "/api/study":
                return self.json_response(200, self.study.record(payload))
            if path == "/api/groups":
                return self.json_response(201, self.store.create(payload))
            return self.json_response(200, self.store.join(payload))
        except (ValueError, UnicodeError) as error:
            self.json_response(400, {"error": str(error)})
        except LookupError as error:
            self.json_response(404, {"error": str(error)})
        except OSError:
            self.json_response(500, {"error": "Could not save local data."})


def make_server(host="127.0.0.1", port=8000, data_file=DEFAULT_DATA):
    return ThreadingHTTPServer((host, port), partial(
        Handler, store=GroupStore(data_file), study=StudyStore(Path(data_file).with_name("study.json"))))


def main():
    parser = argparse.ArgumentParser(description="Start the BrainQuery website and Python API.")
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()
    try:
        server = make_server(port=args.port)
    except OSError as error:
        parser.exit(1, f"Cannot start server: {error}\nTry a different port: --port 8001\n")
    print(f"BrainQuery is running at http://localhost:{args.port}", flush=True)
    print("Press Ctrl+C to stop.", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
