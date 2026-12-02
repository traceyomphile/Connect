# app.services.groups.py

import asyncio

from ..errors import AppError
from ..models import GroupCreate, GroupMessageCreate, GroupUpdate
from ..ports import EventPublisher, TransactionFactory
from ..utils.datetime import utc_now
from .policies import (
    message_dict,
    require_group_admin,
    require_group_member,
    require_direct_connection,
    validate_message
)

class GroupService:
    def __init__(self, transactions: TransactionFactory, events: EventPublisher):
        self.transactions = transactions
        self.events = events

    def list_groups(self, user: dict):
        with self.transactions() as uow:
            rows = uow.groups.list_for_user(user['id'])
        return [dict(row) for row in rows]

    def create_group(self, body: GroupCreate, user: dict):
        name = body.name.strip()

        if len(name) < 3:
            raise AppError(
                422,
                "Group name must contain at least 3 characters"
            )

        with self.transactions(write=True) as uow:

            if uow.groups.name_exists(name):
                raise AppError(
                    status_code=409,
                    detail='Group name already exists'
                )

            member_ids = {user['id']}

            for username in body.members:
                member = uow.users.by_username(username)

                if member is None:
                    raise AppError(
                        status_code=404,
                        detail=f"User '{username}' not found"
                    )

                if member['id'] != user['id']:
                    require_direct_connection(
                        uow,
                        user['id'],
                        member['id']
                    )

                member_ids.add(member['id'])

            cursor = uow.groups.create(
                name,
                user['id'],
                utc_now()
            )

            group_id = cursor.lastrowid

            uow.groups.add_initial_members([
                (
                    group_id,
                    member_id,
                    utc_now(),
                    'admin' if member_id == user['id'] else 'member'
                )
                for member_id in member_ids
            ])

        return {
            'id': group_id,
            'name': name,
            'creator_id': user['id'],
            'members': len(member_ids)
        }

    def _update_group(self, group_id: int, body: GroupUpdate, user: dict):
        fields = body.model_fields_set
        if not fields:
            raise AppError(status_code=422, detail='No group changes were supplied')
        with self.transactions(write=True) as uow:
            require_group_admin(uow, group_id, user['id'])
            updates = {}
            if 'name' in fields:
                name = (body.name or '').strip()
                if len(name) < 3:
                    raise AppError(status_code=422, detail='Group name must contain at least 3 characters')
                duplicate = uow.groups.name_taken(name, group_id)
                if duplicate:
                    raise AppError(status_code=409, detail='Group name already exists')
                updates['name'] = name
            if 'description' in fields:
                updates['description'] = (body.description or '').strip()
            if 'profile_media_id' in fields:
                if body.profile_media_id is not None:
                    media = uow.media.owned_type(body.profile_media_id, user['id'])
                    if media is None:
                        raise AppError(status_code=404, detail='Uploaded profile picture not found')
                    if not media['content_type'].startswith('image/'):
                        raise AppError(status_code=422, detail='Group profile picture must be an image')
                updates['profile_media_id'] = body.profile_media_id
            uow.groups.update_fields(updates, group_id)
            row = uow.groups.summary(user['id'], group_id)
            member_ids = uow.groups.active_ids(group_id)
        return row, member_ids

    async def update_group(self, group_id: int, body: GroupUpdate, user: dict):
        row, member_ids = await asyncio.to_thread(self._update_group, group_id, body, user)
        result = dict(row)
        event_data = {'group_id': group_id, 'name': result['name'], 'description': result['description'], 'profile_media_id': result['profile_media_id']}
        for member_id in member_ids:
            await self.events.send(member_id, {'type': 'group_updated', 'data': event_data})
        return result

    def group_history(self, group_id: int, after_id: int, limit: int, user: dict):
        with self.transactions() as uow:
            require_group_member(uow, group_id, user['id'])
            rows = uow.messages.group_history(group_id, after_id, limit)
        return [message_dict(row) for row in rows]

    def _save_group_message(self, group_id: int, body: GroupMessageCreate, user: dict):
        validate_message(body.content, body.media_id)
        with self.transactions(write=True) as uow:
            require_group_member(uow, group_id, user['id'])
            if body.media_id is not None and uow.media.owned(body.media_id, user['id']) is None:
                raise AppError(status_code=404, detail='Uploaded media not found')
            cursor = uow.messages.insert_group(user['id'], group_id, body.content, body.media_id, utc_now())
            row = uow.messages.get(cursor.lastrowid)
            members = uow.groups.other_active_ids(group_id, user['id'])
        return row, members

    async def send_group(self, group_id: int, body: GroupMessageCreate, user: dict):
        row, members = await asyncio.to_thread(self._save_group_message, group_id, body, user)
        message = message_dict(row)
        for member_id in members:
            await self.events.send(member_id, {'type': 'message', 'data': message})
        return message