# app.services.direct_messages.py

import asyncio

from ..errors import AppError
from ..models import DirectMessageCreate
from ..ports import EventPublisher, PresenceReader, TransactionFactory
from ..utils.datetime import utc_now
from .policies import message_dict, require_direct_connection, validate_message


class DirectMessageService:
    def __init__(
        self,
        transactions: TransactionFactory,
        events: EventPublisher,
        presence: PresenceReader,
    ):
        self.transactions = transactions
        self.events = events
        self.presence = presence

    def direct_conversations(self, user: dict):
        with self.transactions() as uow:
            rows = uow.messages.conversations(user['id'])
        return [{**dict(row), 'online': self.presence.is_online(row['id'])} for row in rows]

    def direct_history(self, username: str, after_id: int, limit: int, user: dict):
        with self.transactions() as uow:
            peer = uow.users.by_username(username)
            if peer is None:
                raise AppError(status_code=404, detail='User not found')
            require_direct_connection(uow, user['id'], peer['id'])
            rows = uow.messages.direct_history(user['id'], peer['id'], after_id, limit)
        return [message_dict(row) for row in rows]

    def _save_direct(self, body: DirectMessageCreate, user: dict):
        validate_message(body.content, body.media_id)
        with self.transactions(write=True) as uow:
            recipient = uow.users.by_username(body.recipient)
            if recipient is None:
                raise AppError(status_code=404, detail='Recipient not found')
            require_direct_connection(uow, user['id'], recipient['id'])
            if body.media_id is not None and uow.media.owned(body.media_id, user['id']) is None:
                raise AppError(status_code=404, detail='Uploaded media not found')
            cursor = uow.messages.insert_direct(user['id'], recipient['id'], body.content, body.media_id, utc_now())
            row = uow.messages.get(cursor.lastrowid)
        return recipient, row

    async def send_direct(self, body: DirectMessageCreate, user: dict):
        recipient, row = await asyncio.to_thread(self._save_direct, body, user)
        message = message_dict(row)
        delivered = await self.events.send(recipient['id'], {'type': 'message', 'data': message})
        if delivered:
            await asyncio.to_thread(self._mark_delivered, message['id'])
            message['delivery_status'] = 'delivered'
            await self.events.send(user['id'], {'type': 'message_receipt', 'data': {'peer': recipient['username'], 'up_to_id': message['id'], 'status': 'delivered'}})
        return message

    def _mark_delivered(self, message_id: int) -> None:
        with self.transactions(write=True) as uow:
            uow.messages.mark_delivered(utc_now(), message_id)

    def _mark_seen(self, username: str, user: dict):
        seen_at = utc_now()
        with self.transactions(write=True) as uow:
            peer = uow.users.by_username(username)
            if peer is None:
                raise AppError(status_code=404, detail='User not found')
            require_direct_connection(uow, user['id'], peer['id'])
            latest = uow.messages.latest_direct(peer['id'], user['id'])['latest_id']
            if latest is not None:
                uow.messages.mark_seen(seen_at, peer['id'], user['id'], latest)
        return peer, latest

    async def mark_direct_seen(self, username: str, user: dict):
        peer, latest = await asyncio.to_thread(self._mark_seen, username, user)
        if latest is not None:
            await self.events.send(peer['id'], {'type': 'message_receipt', 'data': {'peer': user['username'], 'up_to_id': latest, 'status': 'seen'}})
        return {'up_to_id': latest, 'status': 'seen'}