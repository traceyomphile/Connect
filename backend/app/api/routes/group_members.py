# app.api.routes.group_messages.py

from fastapi import APIRouter, Depends

from ...models import AdminUpdate, MemberCreate
from ...services.group_members import GroupMembershipService
from ..dependencies import get_current_user, get_group_members_service

router = APIRouter(tags=["group_members"])

@router.get('/groups/{group_id}/members')
def group_members(
    group_id: int,
    user = Depends(get_current_user),
    service: GroupMembershipService = Depends(get_group_members_service),
):
    return service.group_members(group_id, user)


@router.post('/groups/{group_id}/members', status_code=201)
async def add_member(
    group_id: int,
    body: MemberCreate,
    user = Depends(get_current_user),
    service: GroupMembershipService = Depends(get_group_members_service),
):
    return await service.add_member(group_id, body, user)


@router.delete('/groups/{group_id}/members/me', status_code=204)
async def leave_group(
    group_id: int,
    user = Depends(get_current_user),
    service: GroupMembershipService = Depends(get_group_members_service),
):
    return await service.leave_group(group_id, user)


@router.delete('/groups/{group_id}/members/{username}')
async def remove_group_member(
    group_id: int,
    username: str,
    user = Depends(get_current_user),
    service: GroupMembershipService = Depends(get_group_members_service),
):
    return await service.remove_group_member(group_id, username, user)


@router.patch('/groups/{group_id}/members/{username}/admin')
async def update_member_admin(
    group_id: int,
    username: str,
    body: AdminUpdate,
    user = Depends(get_current_user),
    service: GroupMembershipService = Depends(get_group_members_service),
):
    return await service.update_member_admin(group_id, username, body, user)