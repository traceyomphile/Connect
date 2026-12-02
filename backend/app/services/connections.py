# app.services.connection.py

import asyncio

from ..errors import AppError
from ..models import ConnectionCreate, ConnectionDecision
from ..ports import EventPublisher, PresenceReader, TransactionFactory
from ..utils.datetime import utc_now
from .policies import connection_pair


class ConnectionService:
    def __init__(
        self,
        transactions: TransactionFactory,
        events: EventPublisher,
        presence: PresenceReader,
    ):
        self.transactions = transactions
        self.events = events
        self.presence = presence

    def incoming_connection_requests(self, user: dict):
        with self.transactions() as uow:
            rows = uow.connections.incoming(user['id'])
        return [{**dict(row), 'online': self.presence.is_online(row['id']), 'connection_status': 'pending_incoming'} for row in rows]

    def _save_request(self, body: ConnectionCreate, user: dict):
        with self.transactions(write=True) as uow:
            recipient = uow.users.by_username(body.username.strip())
            if recipient is None:
                raise AppError(status_code=404, detail='User not found')
            if recipient['id'] == user['id']:
                raise AppError(status_code=422, detail='You cannot connect with yourself')
            user_one_id, user_two_id = connection_pair(user['id'], recipient['id'])
            existing = uow.connections.find(user_one_id, user_two_id)
            if existing and existing['status'] == 'accepted':
                raise AppError(status_code=409, detail='You are already connected')
            if existing and existing['status'] == 'pending':
                detail = 'This user has already sent you a connect request' if existing['requested_by_id'] != user['id'] else 'Connect request already sent'
                raise AppError(status_code=409, detail=detail)
            created_at = utc_now()
            uow.connections.save_request(user_one_id, user_two_id, user['id'], created_at)
        return recipient, created_at

    async def send_connection_request(self, body: ConnectionCreate, user: dict):
        recipient, created_at = await asyncio.to_thread(self._save_request, body, user)
        payload = {'username': user['username'], 'created_at': created_at}
        await self.events.send(recipient['id'], {'type': 'connection_request', 'data': payload})
        return {'username': recipient['username'], 'status': 'pending_outgoing', 'created_at': created_at}

    def _respond_to_request(self, username: str, body: ConnectionDecision, user: dict):
        with self.transactions(write=True) as uow:
            requester = uow.users.by_username(username)
            if requester is None:
                raise AppError(status_code=404, detail='User not found')
            user_one_id, user_two_id = connection_pair(user['id'], requester['id'])
            pending = uow.connections.pending(user_one_id, user_two_id, requester['id'])
            if pending is None:
                raise AppError(status_code=404, detail='Pending connect request not found')
            status = 'accepted' if body.action == 'accept' else 'rejected'
            uow.connections.respond(status, utc_now(), user_one_id, user_two_id)
        return requester, status

    async def respond_to_connection_request(
        self,
        username: str,
        body: ConnectionDecision,
        user: dict,
    ):
        requester, status = await asyncio.to_thread(self._respond_to_request, username, body, user)
        await self.events.send(requester['id'], {'type': f'connection_{status}', 'data': {'username': user['username']}})
        return {'username': requester['username'], 'status': status}

    def contacts(self, user: dict):
        with self.transactions() as uow:
            rows = uow.connections.contacts(user['id'])

        return [
            {
                **row,
                'online': self.presence.is_online(row['id'])
            }
            for row in rows
        ]
