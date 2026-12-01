# app.api.routes.direct_messages

from fastapi import APIRouter, Depends, Query

from ...models import DirectMessageCreate
from ...services.direct_messages import DirectMessageService
from ..dependencies import get_current_user, get_direct_messages_service

router = APIRouter(tags=["direct_messages"])

@router.get('/conversations')
def direct_conversations(
    user = Depends(get_current_user),
    service: DirectMessageService = Depends(get_direct_messages_service),
):
    return service.direct_conversations(user)


@router.get('/messages/direct/{username}')
def direct_history(
    username: str,
    after_id: int = 0,
    limit: int = Query(100, ge=1, le=500),
    user = Depends(get_current_user),
    service: DirectMessageService = Depends(get_direct_messages_service),
):
    return service.direct_history(username, after_id, limit, user)


@router.post('/messages/direct', status_code=201)
async def send_direct(
    body: DirectMessageCreate,
    user = Depends(get_current_user),
    service: DirectMessageService = Depends(get_direct_messages_service),
):
    return await service.send_direct(body, user)


@router.post('/messages/direct/{username}/seen')
async def mark_direct_seen(
    username: str,
    user = Depends(get_current_user),
    service: DirectMessageService = Depends(get_direct_messages_service),
):
    return await service.mark_direct_seen(username, user)