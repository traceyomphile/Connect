# app.api.routes.users
from fastapi import APIRouter, Depends, Query

from ...models import AccountDelete, AccountUpdate, PasswordUpdate
from ...services.users import UserService
from ..dependencies import get_current_user, get_users_service

router = APIRouter(tags=["users"])

@router.get('/users')
@router.get('/users/', include_in_schema=False)
def users(
    search: str = Query('', max_length=50),
    user = Depends(get_current_user),
    service: UserService = Depends(get_users_service),
):
    return service.users(search, user)


@router.patch('/users/me')
def update_account(
    body: AccountUpdate,
    user = Depends(get_current_user),
    service: UserService = Depends(get_users_service),
):
    return service.update_account(body, user)


@router.post('/users/me/password', status_code=204)
def change_password(
    body: PasswordUpdate,
    user = Depends(get_current_user),
    service: UserService = Depends(get_users_service),
):
    return service.change_password(body, user)


@router.delete('/users/me', status_code=204)
async def delete_account(
    body: AccountDelete,
    user = Depends(get_current_user),
    service: UserService = Depends(get_users_service),
):
    return await service.delete_account(body, user)