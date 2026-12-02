# app.services.group_members.py

import asyncio

from ..errors import AppError
from ..models import AdminUpdate, MemberCreate
from ..ports import EventPublisher, PresenceReader, TransactionFactory
from ..utils.datetime import utc_now
from .policies import (
    message_dict,
    require_group_admin,
    require_group_member,
    require_direct_connection
)

class GroupMembershipService:
    def __init__(
        self,
        transactions: TransactionFactory,
        events: EventPublisher,
        presence: PresenceReader,
    ):
        self.transactions = transactions
        self.events = events
        self.presence = presence

    def group_members(self, group_id: int, user: dict):
        with self.transactions() as uow:
            group = require_group_member(uow, group_id, user['id'])
            rows = uow.groups.list_members(group_id, group['creator_id'])
        return [{**dict(row), 'online': self.presence.is_online(row['id'])} for row in rows]

    def _add_member(self, group_id: int, body: MemberCreate, user: dict):
        with self.transactions(write=True) as uow:
            require_group_admin(uow, group_id, user['id'])
            member = uow.users.by_username(body.username)
            if member is None:
                raise AppError(status_code=404, detail='User not found')
            existing = uow.groups.membership_status(group_id, member['id'])
            added = existing is None or not existing['is_active']
            if added:
                require_direct_connection(
                    uow,
                    user['id'],
                    member['id']
                )
            if existing is None:
                uow.groups.add_member(group_id, member['id'], utc_now())
            elif not existing['is_active']:
                uow.groups.reactivate_member(utc_now(), group_id, member['id'])
            system_message = None
            if added:
                message_cursor = uow.messages.insert_system(user['id'], group_id, f"{user['username']} added {member['username']}", 1, utc_now())
            if added:
                message_row = uow.messages.get(message_cursor.lastrowid)
                system_message = message_dict(message_row)
            member_count = uow.groups.active_count(group_id)
            member_ids = uow.groups.active_ids(group_id)
        return member, added, system_message, member_count, member_ids

    async def add_member(self, group_id: int, body: MemberCreate, user: dict):
        member, added, system_message, member_count, member_ids = await asyncio.to_thread(self._add_member, group_id, body, user)
        if added:
            await self.events.send(member['id'], {'type': 'group_added', 'data': {'group_id': group_id, 'member_count': member_count}})
            for member_id in member_ids:
                if member_id != member['id']:
                    await self.events.send(member_id, {'type': 'group_members_changed', 'data': {'group_id': group_id, 'member_count': member_count}})
            for member_id in member_ids:
                await self.events.send(member_id, {'type': 'message', 'data': system_message})
        return {'group_id': group_id, 'username': member['username'], 'member_count': member_count}

    def _leave_group(self, group_id: int, user: dict):
        with self.transactions(write=True) as uow:
            group = require_group_member(uow, group_id, user['id'])
            if group['creator_id'] == user['id']:
                raise AppError(status_code=409, detail='The creator cannot leave; delete or transfer the group')
            uow.groups.deactivate_member(utc_now(), group_id, user['id'])
            cursor = uow.messages.insert_system(user['id'], group_id, f"{user['username']} left the group", 1, utc_now())
            message = message_dict(uow.messages.get(cursor.lastrowid))
            remaining_ids = uow.groups.active_ids(group_id)
            member_count = len(remaining_ids)
        return message, remaining_ids, member_count

    async def leave_group(self, group_id: int, user: dict):
        message, remaining_ids, member_count = await asyncio.to_thread(self._leave_group, group_id, user)
        for member_id in remaining_ids:
            await self.events.send(member_id, {'type': 'group_members_changed', 'data': {'group_id': group_id, 'member_count': member_count}})
            await self.events.send(member_id, {'type': 'message', 'data': message})

    def _remove_member(self, group_id: int, username: str, user: dict):
        with self.transactions(write=True) as uow:
            group = require_group_member(uow, group_id, user['id'])
            if group['creator_id'] != user['id']:
                raise AppError(status_code=403, detail='Only the group creator can remove members')
            member = uow.users.by_username(username)
            if member is None:
                raise AppError(status_code=404, detail='User not found')
            if member['id'] == group['creator_id']:
                raise AppError(status_code=409, detail='The group creator cannot be removed')
            cursor = uow.groups.remove_active_member(utc_now(), group_id, member['id'])
            if not cursor.rowcount:
                raise AppError(status_code=404, detail='User is not a group member')
            message_cursor = uow.messages.insert_system(user['id'], group_id, f"{user['username']} removed {member['username']}", 1, utc_now())
            system_message = message_dict(uow.messages.get(message_cursor.lastrowid))
            member_count = uow.groups.active_count(group_id)
            remaining_ids = uow.groups.active_ids(group_id)
        return member, system_message, member_count, remaining_ids

    async def remove_group_member(self, group_id: int, username: str, user: dict):
        member, system_message, member_count, remaining_ids = await asyncio.to_thread(self._remove_member, group_id, username, user)
        await self.events.send(member['id'], {'type': 'group_removed', 'data': {'group_id': group_id}})
        for member_id in remaining_ids:
            await self.events.send(member_id, {'type': 'group_members_changed', 'data': {'group_id': group_id, 'member_count': member_count}})
            await self.events.send(member_id, {'type': 'message', 'data': system_message})
        return {'group_id': group_id, 'username': member['username'], 'member_count': member_count}

    def _update_admin(self, group_id: int, username: str, body: AdminUpdate, user: dict):
        with self.transactions(write=True) as uow:
            group = require_group_member(uow, group_id, user['id'])
            if group['creator_id'] != user['id']:
                raise AppError(status_code=403, detail='Only the group owner can change admin rights')
            member = uow.users.by_username(username)
            if member is None:
                raise AppError(status_code=404, detail='User not found')
            if member['id'] == group['creator_id']:
                raise AppError(status_code=409, detail='The group owner always remains an admin')
            membership = uow.groups.active_role(group_id, member['id'])
            if membership is None:
                raise AppError(status_code=404, detail='User is not a current group member')
            role = 'admin' if body.is_admin else 'member'
            changed = membership['role'] != role
            system_message = None
            if changed:
                uow.groups.set_role(role, group_id, member['id'])
                action = 'made' if body.is_admin else 'removed'
                suffix = 'an admin' if body.is_admin else 'as an admin'
                cursor = uow.messages.insert_system(user['id'], group_id, f"{user['username']} {action} {member['username']} {suffix}", 1, utc_now())
                system_message = message_dict(uow.messages.get(cursor.lastrowid))
            member_ids = uow.groups.active_ids(group_id)
        return member, role, changed, system_message, member_ids

    async def update_member_admin(
        self,
        group_id: int,
        username: str,
        body: AdminUpdate,
        user: dict,
    ):
        member, role, changed, system_message, member_ids = await asyncio.to_thread(self._update_admin, group_id, username, body, user)
        if changed:
            for member_id in member_ids:
                await self.events.send(member_id, {'type': 'group_members_changed', 'data': {'group_id': group_id, 'member_count': len(member_ids)}})
                await self.events.send(member_id, {'type': 'message', 'data': system_message})
        return {'group_id': group_id, 'username': member['username'], 'role': role}