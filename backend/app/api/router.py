# app.api.router.py

from fastapi import APIRouter
from .routes import (
    auth, 
    users, 
    connections, 
    direct_messages, 
    groups, 
    group_members, 
    media, 
    health,
)

router = APIRouter(prefix="/api")

for module in (
    auth, 
    users, 
    connections, 
    direct_messages, 
    groups, 
    group_members, 
    media, 
    health
):
    router.include_router(module.router)