# app.services.calls.py

import asyncio
import time
from dataclasses import dataclass, field
from uuid import UUID

from ..errors import AppError
from ..ports import EventPublisher, PresenceReader, TransactionFactory
from ..utils.datetime import utc_now
from .policies import message_dict, require_direct_connection

CALL_EVENTS = {
    "call_start", "call_offer", "call_answer", "ice_candidate",
    "call_connected", "call_reject", "call_end", "call_failed",
}


@dataclass
class CallSession:
    id: str
    caller_id: int
    callee_id: int
    caller: str
    callee: str
    kind: str
    started_at: str = field(default_factory=utc_now)
    offered: bool = False
    answered: bool = False
    connected: set[int] = field(default_factory=set)
    connected_at: float | None = None
    timeout: asyncio.Task | None = None

    def other(self, user_id: int) -> tuple[int, str]:
        if user_id == self.caller_id:
            return self.callee_id, self.callee
        return self.caller_id, self.caller


class CallService:
    def __init__(self, transactions: TransactionFactory, events: EventPublisher,
                 presence: PresenceReader, ring_timeout: float = 45):
        self.transactions = transactions
        self.events = events
        self.presence = presence
        self.ring_timeout = ring_timeout
        self._calls: dict[str, CallSession] = {}
        self._lock = asyncio.Lock()

    def _resolve(self, user_id: int, target: str, call_id: str) -> dict:
        with self.transactions() as uow:
            recipient = uow.users.by_username(target)
            if recipient is None or recipient["id"] == user_id:
                raise AppError(404, "Call target not found")
            require_direct_connection(uow, user_id, recipient["id"])
            if uow.messages.call_exists(call_id):
                raise AppError(409, "Call ID has already been used")
        return recipient

    def _persist(self, call: CallSession, status: str, reason: str, duration: int) -> dict | None:
        with self.transactions(write=True) as uow:
            if not uow.users.get(call.caller_id) or not uow.users.get(call.callee_id):
                return None  # Account deleted; do not recreate deleted history.
            row = uow.messages.insert_call(
                call.caller_id, call.callee_id, call.id, call.kind, status,
                call.started_at, utc_now(), duration, reason,
            )
        return message_dict(row)

    def _delivered(self, message_id: int) -> None:
        with self.transactions(write=True) as uow:
            uow.messages.mark_delivered(utc_now(), message_id)

    async def _finish(self, call: CallSession, reason: str) -> None:
        # Called with the lock held. Persist first, then publish.
        duration = 0 if call.connected_at is None else max(0, int(time.monotonic() - call.connected_at))
        status = "completed" if call.connected_at is not None else "missed"
        if reason == "declined" and status != "completed":
            status = "declined"
        message = await asyncio.to_thread(self._persist, call, status, reason, duration)
        self._calls.pop(call.id, None)
        if call.timeout and call.timeout is not asyncio.current_task():
            call.timeout.cancel()
        data = {"call_id": call.id, "status": status, "reason": reason}
        await self.events.send(call.caller_id, {"type": "call_finished", "from": call.callee, "data": data})
        # For offline/busy attempts the callee may have a different live call;
        # the client ignores terminal events for nonmatching IDs.
        await self.events.send(call.callee_id, {"type": "call_finished", "from": call.caller, "data": data})
        if message is None:
            return
        delivered = await self.events.send(call.callee_id, {"type": "message", "data": message})
        if delivered:
            await asyncio.to_thread(self._delivered, message["id"])
            message["delivery_status"] = "delivered"
        await self.events.send(call.caller_id, {"type": "message", "data": message})

    async def _expire(self, call_id: str) -> None:
        await asyncio.sleep(self.ring_timeout)
        async with self._lock:
            call = self._calls.get(call_id)
            if call and call.connected_at is None:
                await self._finish(call, "no_answer" if not call.answered else "connection_failed")

    def _busy(self, user_id: int) -> bool:
        return any(user_id in (call.caller_id, call.callee_id) for call in self._calls.values())

    async def _start(self, user: dict, call_id: str, event: dict, data: dict) -> None:
        if call_id in self._calls:
            raise AppError(409, "Call ID already active")
        if self._busy(user["id"]):
            raise AppError(409, "You already have a call in progress")
        kind = data.get("kind")
        target = event.get("target")
        if kind not in ("audio", "video") or not isinstance(target, str):
            raise AppError(422, "Invalid call target or kind")
        recipient = await asyncio.to_thread(self._resolve, user["id"], target, call_id)
        call = CallSession(call_id, user["id"], recipient["id"], user["username"], recipient["username"], kind)
        if not self.presence.is_online(call.callee_id):
            await self._finish(call, "offline")
            return
        if self._busy(call.callee_id):
            await self._finish(call, "busy")
            return
        self._calls[call_id] = call
        call.timeout = asyncio.create_task(self._expire(call_id))
        await self.events.send(call.caller_id, {
            "type": "call_started", "from": call.callee,
            "data": {"call_id": call.id, "kind": call.kind},
        })

    async def handle(self, user: dict, event: dict) -> None:
        data = event.get("data")
        if not isinstance(data, dict):
            raise AppError(422, "Missing call data")
        call_id = data.get("call_id")
        try:
            if not isinstance(call_id, str) or str(UUID(call_id)) != call_id:
                raise ValueError
        except ValueError:
            raise AppError(422, "Invalid call ID") from None
        event_type = event["type"]
        user_id = user["id"]
        async with self._lock:
            if event_type == "call_start":
                await self._start(user, call_id, event, data)
                return
            call = self._calls.get(call_id)
            if call is None:
                # A second hangup or late ICE packet after termination is harmless.
                return
            if user_id not in (call.caller_id, call.callee_id):
                raise AppError(403, "Not a participant in this call")
            other_id, other_name = call.other(user_id)
            if event_type == "call_end":
                await self._finish(call, "ended" if call.connected_at is not None else "cancelled")
                return
            if event_type == "call_failed":
                await self._finish(call, "connection_failed")
                return
            if event_type == "call_reject":
                if user_id != call.callee_id or not call.offered or call.answered:
                    raise AppError(409, "Call cannot be declined now")
                await self._finish(call, "declined")
                return
            if event_type == "call_connected":
                if not call.answered:
                    raise AppError(409, "Call has not been answered")
                call.connected.add(user_id)
                if len(call.connected) == 2 and call.connected_at is None:
                    call.connected_at = time.monotonic()
                    if call.timeout:
                        call.timeout.cancel()
                return
            if event_type == "call_offer":
                if user_id != call.caller_id or call.offered or not isinstance(data.get("sdp"), dict):
                    raise AppError(409, "Invalid call offer")
                call.offered = True
            elif event_type == "call_answer":
                if user_id != call.callee_id or not call.offered or call.answered or not isinstance(data.get("sdp"), dict):
                    raise AppError(409, "Invalid call answer")
                call.answered = True
            elif event_type == "ice_candidate":
                if not call.offered or (user_id == call.callee_id and not call.answered) or not isinstance(data.get("candidate"), dict):
                    raise AppError(409, "Invalid ICE candidate")
            else:
                raise AppError(422, "Unknown call event")
            delivered = await self.events.send(other_id, {
                "type": event_type, "from": user["username"],
                "data": {**data, "call_id": call.id, "kind": call.kind},
            })
            if not delivered:
                await self._finish(call, "offline" if not call.answered else "disconnected")

    async def disconnected(self, user_id: int) -> None:
        async with self._lock:
            if self.presence.is_online(user_id):
                return
            for call in list(self._calls.values()):
                if user_id in (call.caller_id, call.callee_id):
                    await self._finish(call, "disconnected")

