# app.api.routes.auth.py

from fastapi import APIRouter, Depends

from ...models import Credentials
from ...services.auth import AuthService
from ..dependencies import get_current_user, get_auth_service

router = APIRouter(prefix="/auth", tags=["auth"])

@router.post('/register', status_code=201)
def register(body: Credentials, service: AuthService = Depends(get_auth_service)):
    return service.register(body)


@router.post('/login')
def login(body: Credentials, service: AuthService = Depends(get_auth_service)):
    return service.login(body)


@router.get("/me")
def me(user = Depends(get_current_user)):
    return user