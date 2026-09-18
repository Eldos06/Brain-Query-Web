# Architecture

```text
HTML, CSS, and JavaScript web application
        │ HTTPS
        ▼
Caddy gateway
        │ REST + WebSockets
        ▼
FastAPI application ────────────── PostgreSQL
        │                         Private object storage
        │ queue jobs + events
        ▼
      Redis
        ▼
Celery workers ─────────────────── AI provider
```

The API and workers share domain modules. FastAPI handles short request/response work and queues slow extraction or generation. Celery workers retrieve private source objects, extract and chunk them, call the configured AI adapter, validate the result, and persist generated cards. Redis carries jobs and transient live events; PostgreSQL remains the system of record.
