# app.api.routes.groups

from fastapi import APIRouter, Depends, Query

from ...models import GroupCreate, GroupMessageCreate, GroupUpdate
from ...services.groups import GroupService
from ..dependencies import get_current_user, get_groups_service

router = APIRouter(tags=["groups"])

@router.get('/groups')
def list_groups(user = Depends(get_current_user), service: GroupService = Depends(get_groups_service)):
    return service.list_groups(user)


@router.post('/groups', status_code=201)
def create_group(
    body: GroupCreate,
    user = Depends(get_current_user),
    service: GroupService = Depends(get_groups_service),
):
    return service.create_group(body, user)


@router.patch('/groups/{group_id}')
async def update_group(
    group_id: int,
    body: GroupUpdate,
    user = Depends(get_current_user),
    service: GroupService = Depends(get_groups_service),
):
    return await service.update_group(group_id, body, user)


@router.get('/groups/{group_id}/messages')
def group_history(
    group_id: int,
    after_id: int = 0,
    limit: int = Query(100, ge=1, le=500),
    user = Depends(get_current_user),
    service: GroupService = Depends(get_groups_service),
):
    return service.group_history(group_id, after_id, limit, user)


@router.post('/groups/{group_id}/messages', status_code=201)
async def send_group(
    group_id: int,
    body: GroupMessageCreate,
    user = Depends(get_current_user),
    service: GroupService = Depends(get_groups_service),
):
    return await service.send_group(group_id, body, user)