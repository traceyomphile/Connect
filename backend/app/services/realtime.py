# app.services.realtime.py

from ..errors import AppError
from ..ports import EventPublisher, TransactionFactory
from ..utils.datetime import utc_now
from .policies import connection_pair


CALL_EVENTS = {"call_offer", "call_answer", "ice_candidate", "call_reject", "call_end"}


class RealtimeService:
    def __init__(self, transactions: TransactionFactory, events: EventPublisher):
        self.transactions = transactions
        self.events = events

    def collect_pending_receipts(self, user_id: int) -> list[dict]:
        with self.transactions(write=True) as uow:
            pending = uow.messages.pending_receipts(user_id)
            uow.messages.deliver_pending(utc_now(), user_id)
        return pending

    async def notify_receipts(self, username: str, pending: list[dict]) -> None:
        for receipt in pending:
            await self.events.send(receipt["sender_id"], {
                "type": "message_receipt",
                "data": {"peer": username, "up_to_id": receipt["up_to_id"],
                         "status": "delivered"},
            })

    def resolve_call_target(self, user_id: int, target: str) -> int:
        with self.transactions() as uow:
            recipient = uow.users.by_username(target)
            if recipient is None:
                raise AppError(404, "Call target not found")
            first, second = connection_pair(user_id, recipient["id"])
            if not uow.connections.accepted(first, second):
                raise AppError(403, "Connect request must be accepted before calling this user")
        return recipient["id"]

    async def relay_call(self, recipient_id: int, username: str, event: dict) -> None:
        await self.events.send(recipient_id, {
            "type": event["type"], "from": username, "data": event.get("data"),
        })

    def touch_last_seen(self, user_id: int) -> None:
        with self.transactions(write=True) as uow:
            uow.users.touch(utc_now(), user_id)