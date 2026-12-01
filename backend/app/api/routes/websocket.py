# app.api.routes.websocket.py

from fastapi import APIRouter, Depends, Query, WebSocket, WebSocketDisconnect
from starlette.concurrency import run_in_threadpool

from ...errors import AppError
from ...services.realtime import CALL_EVENTS, RealtimeService
from ...services.auth import AuthService
from ...infrastructure.websocket_manager import ConnectionManager
from ..dependencies import get_auth_service, get_realtime_service, get_connection_manager

router = APIRouter()


@router.websocket("/ws")
async def websocket_endpoint(
    websocket: WebSocket,
    token: str = Query(...),
    auth: AuthService = Depends(get_auth_service),
    realtime: RealtimeService = Depends(get_realtime_service),
    manager: ConnectionManager = Depends(get_connection_manager),
):
    try:
        user = await run_in_threadpool(auth.authenticate, token)
    except AppError:
        await websocket.close(code=4401)
        return
    user_id, username = user["id"], user["username"]
    await manager.connect(user_id, websocket)
    try:
        await manager.send(user_id, {"type": "connected", "data": {"username": username}})
        pending = await run_in_threadpool(realtime.collect_pending_receipts, user_id)
        await realtime.notify_receipts(username, pending)
        while True:
            event = await websocket.receive_json()
            if not isinstance(event, dict):
                await websocket.send_json({"type": "error", "detail": "Invalid event"})
                continue
            event_type = event.get("type")
            if event_type == "ping":
                await websocket.send_json({"type": "pong"})
            elif isinstance(event_type, str) and event_type in CALL_EVENTS:
                try:
                    recipient_id = await run_in_threadpool(
                        realtime.resolve_call_target, user_id, str(event.get("target"))
                    )
                    await realtime.relay_call(recipient_id, username, event)
                except AppError as error:
                    await websocket.send_json({"type": "error", "detail": error.detail})
            else:
                await websocket.send_json({"type": "error", "detail": "Unknown event type"})
    except WebSocketDisconnect:
        pass
    finally:
        await manager.disconnect(user_id, websocket)
        if not manager.is_online(user_id):
            await run_in_threadpool(realtime.touch_last_seen, user_id)