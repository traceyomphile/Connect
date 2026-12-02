# app.api.routes.connections.py

from fastapi import APIRouter, Depends

from ...models import ConnectionCreate, ConnectionDecision
from ...services.connections import ConnectionService
from ..dependencies import get_current_user, get_connections_service

router = APIRouter(prefix="/connections", tags=["connections"])

@router.get('/requests')
def incoming_connection_requests(
    user = Depends(get_current_user),
    service: ConnectionService = Depends(get_connections_service),
):
    return service.incoming_connection_requests(user)


@router.post('/requests', status_code=201)
async def send_connection_request(
    body: ConnectionCreate,
    user = Depends(get_current_user),
    service: ConnectionService = Depends(get_connections_service),
):
    return await service.send_connection_request(body, user)


@router.patch('/requests/{username}')
async def respond_to_connection_request(
    username: str,
    body: ConnectionDecision,
    user = Depends(get_current_user),
    service: ConnectionService = Depends(get_connections_service),
):
    return await service.respond_to_connection_request(username, body, user)

@router.get('/contacts')
def contacts(
    user=Depends(get_current_user),
    service: ConnectionService = Depends(get_connections_service),
):
    return service.contacts(user)