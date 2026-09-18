from fastapi import FastAPI

from app.core.config import settings
from app.modules.generation.router import router as generation_router
from app.modules.groups.router import router as groups_router
from app.modules.sources.router import router as sources_router
from app.modules.live.router import router as live_router

app = FastAPI(title=settings.app_name, version="0.1.0", docs_url="/docs", root_path="/api")
app.include_router(groups_router, prefix="/groups", tags=["groups"])
app.include_router(sources_router, prefix="/sources", tags=["sources"])
app.include_router(generation_router, prefix="/generation", tags=["generation"])
app.include_router(live_router, prefix="/ws", tags=["live"])


@app.get("/health", tags=["system"])
async def health() -> dict[str, str]:
    return {"status": "ok", "service": settings.app_name}
