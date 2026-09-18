# Repository layout

```text
brainquery/
├── frontend/                  # HTML + CSS + vanilla JavaScript + Vite
│   ├── public/
│   └── src/
│       ├── main.js            # Browser navigation and page entry point
│       ├── assets/            # Icons and illustrations
│       ├── components/        # Shared UI and layout components
│       ├── features/          # Product features and their API/hooks/pages
│       ├── services/          # REST, WebSocket, and browser storage clients
│       ├── styles/            # Global tokens and resets
│       └── utils/             # Cross-feature pure helpers
├── backend/                   # FastAPI + Celery
│   ├── alembic/               # Database migrations
│   ├── app/
│   │   ├── common/            # Shared application helpers
│   │   ├── core/              # Config, database, security, logging
│   │   ├── integrations/      # AI, storage, email, and Anki adapters
│   │   ├── modules/           # Business domains
│   │   └── workers/           # Celery entry points
│   └── tests/                 # Unit, integration, and API tests
├── shared/                    # API contract and technical documentation
├── infrastructure/            # Gateway, database, and scripts
├── e2e/                       # Playwright browser tests
├── docker-compose.yml
└── Makefile
```

New backend domains should follow `router → service → repository → database`. Long-running work should enter through a Celery task and call the same service layer. New frontend product work should live under `src/features/<feature>` with its API adapter, page code, and feature-only utilities kept together.
