from fastapi import APIRouter

from app.api.routers import chat, groups, health, learning, study

api_router = APIRouter()
api_router.include_router(chat.router)
api_router.include_router(health.router)
api_router.include_router(groups.router)
api_router.include_router(learning.router)
api_router.include_router(study.router)
