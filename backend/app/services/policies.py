# app.services.policies.py

from ..errors import AppError
from ..ports import UnitOfWork


def message_dict(row: dict) -> dict:
    status = "seen" if row["seen_at"] else "delivered" if row["delivered_at"] else "sent"
    return {
        "id": row["id"],
        "sender": row["sender"],
        "recipient": row["recipient"],
        "group_id": row["group_id"],
        "content": row["content"],
        "media_id": row["media_id"],
        "is_system": bool(row["is_system"]),
        "created_at": row["created_at"],
        "delivery_status": status,
        "call": {
            "id": row["call_id"],
            "kind": row["call_kind"],
            "status": row["call_status"],
            "started_at": row["call_started_at"],
            "duration_seconds": row["call_duration_seconds"],
            "reason": row["call_reason"],
        } if row.get("call_id") else None,
    }


def require_group_member(uow: UnitOfWork, group_id: int, user_id: int):
    group = uow.groups.membership(group_id, user_id)
    if group is None:
        raise AppError(status_code=404, detail='Group not found or you are not a member')
    return group


def require_group_admin(uow: UnitOfWork, group_id: int, user_id: int):
    group = require_group_member(uow, group_id, user_id)
    if group['member_role'] != 'admin':
        raise AppError(status_code=403, detail='Only group admins can do that')
    return group


def validate_message(content: str, media_id: int | None) -> None:
    if not content and media_id is None:
        raise AppError(status_code=422, detail='Message needs text or a media_id')


def connection_pair(first_id: int, second_id: int) -> tuple[int, int]:
    return (first_id, second_id) if first_id < second_id else (second_id, first_id)


def require_direct_connection(uow: UnitOfWork, first_id: int, second_id: int) -> None:
    user_one_id, user_two_id = connection_pair(first_id, second_id)
    connected = uow.connections.accepted(user_one_id, user_two_id)
    if connected is None:
        raise AppError(status_code=403, detail='A connect request must be accepted before you can communicate with this user')