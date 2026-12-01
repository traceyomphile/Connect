# app.api.dependencies.py

from fastapi import Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from starlette.requests import HTTPConnection

from ..container import Services
from ..errors import AppError
from ..services.auth import AuthService

bearer = HTTPBearer(auto_error=False)


def get_services(connection: HTTPConnection) -> Services:
    return connection.app.state.services


def get_auth_service(services: Services = Depends(get_services)):
    return services.auth


def get_users_service(services: Services = Depends(get_services)):
    return services.users


def get_connections_service(services: Services = Depends(get_services)):
    return services.connections


def get_direct_messages_service(services: Services = Depends(get_services)):
    return services.direct_messages


def get_groups_service(services: Services = Depends(get_services)):
    return services.groups


def get_group_members_service(services: Services = Depends(get_services)):
    return services.group_members


def get_media_service(services: Services = Depends(get_services)):
    return services.media


def get_realtime_service(services: Services = Depends(get_services)):
    return services.realtime


def get_connection_manager(services: Services = Depends(get_services)):
    return services.manager


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    auth: AuthService = Depends(get_auth_service),
) -> dict:
    if credentials is None:
        raise AppError(401, "Authentication required")
    return auth.authenticate(credentials.credentials)