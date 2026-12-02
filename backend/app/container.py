# app.container.py

from dataclasses import dataclass

from .config import settings
from .persistence.unit_of_work import transaction
from .infrastructure.security import PBKDF2PasswordHasher, HMACTokenCodec
from .infrastructure.storage import LocalMediaStorage
from .infrastructure.websocket_manager import ConnectionManager
from .services.auth import AuthService
from .services.users import UserService
from .services.connections import ConnectionService
from .services.direct_messages import DirectMessageService
from .services.groups import GroupService
from .services.group_members import GroupMembershipService
from .services.media import MediaService
from .services.realtime import RealtimeService
from .services.calls import CallService


@dataclass(frozen=True)
class Services:
    auth: AuthService
    users: UserService
    connections: ConnectionService
    direct_messages: DirectMessageService
    groups: GroupService
    group_members: GroupMembershipService
    media: MediaService
    realtime: RealtimeService
    manager: ConnectionManager


def build_services() -> Services:
    manager = ConnectionManager()
    passwords = PBKDF2PasswordHasher()
    tokens = HMACTokenCodec(settings.secret_key, settings.token_ttl_seconds)
    storage = LocalMediaStorage(settings.media_directory)
    return Services(
        auth=AuthService(transaction, passwords, tokens),
        users=UserService(transaction, passwords, tokens, manager, manager, storage),
        connections=ConnectionService(transaction, manager, manager),
        direct_messages=DirectMessageService(transaction, manager, manager),
        groups=GroupService(transaction, manager),
        group_members=GroupMembershipService(transaction, manager, manager),
        media=MediaService(transaction, storage, settings.max_upload_bytes),
        realtime=RealtimeService(transaction, manager, CallService(transaction, manager, manager)),
        manager=manager,
    )