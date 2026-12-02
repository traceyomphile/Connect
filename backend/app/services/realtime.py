# app.services.realtime.py

from ..ports import EventPublisher, TransactionFactory
from ..utils.datetime import utc_now
from .calls import CallService

class RealtimeService:
    def __init__(self, transactions: TransactionFactory, events: EventPublisher, calls: CallService):
        self.transactions = transactions
        self.events = events
        self.calls = calls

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

    async def handle_call(self, user: dict, event: dict) -> None:
        await self.calls.handle(user, event)

    async def disconnect_calls(self, user_id: int) -> None:
        await self.calls.disconnected(user_id)

    def touch_last_seen(self, user_id: int) -> None:
        with self.transactions(write=True) as uow:
            uow.users.touch(utc_now(), user_id)