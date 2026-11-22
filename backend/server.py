"""Compatibility launcher for BrainQuery's FastAPI application."""

import argparse
import socket

import uvicorn


def available_port(host: str, preferred_port: int, attempts: int = 20) -> int:
    """Return the preferred port, or the next available local development port."""
    for port in range(preferred_port, preferred_port + attempts):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
            probe.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            if probe.connect_ex((host, port)) != 0:
                return port
    raise OSError(f"No free port was found between {preferred_port} and {preferred_port + attempts - 1}.")


def main() -> None:
    parser = argparse.ArgumentParser(description="Start the BrainQuery website and FastAPI API.")
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()
    host = "127.0.0.1"
    port = available_port(host, args.port)
    if port != args.port:
        print(f"Port {args.port} is busy; starting BrainQuery at http://localhost:{port}", flush=True)
    uvicorn.run("app.main:app", host=host, port=port, reload=False)


if __name__ == "__main__":
    main()
