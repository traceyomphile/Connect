# app.repositories.messages.py

from sqlite3 import Connection

from ..ports import WriteResult

MESSAGE_SELECT = """
SELECT m.id, sender.username AS sender, recipient.username AS recipient,
       m.group_id, m.content, m.media_id, m.is_system, m.created_at,
       m.delivered_at, m.seen_at, m.call_id, m.call_kind, m.call_status,
       m.call_started_at, m.call_duration_seconds, m.call_reason
FROM messages m
JOIN users sender ON sender.id=m.sender_id
LEFT JOIN users recipient ON recipient.id=m.recipient_id"""

class MessagesRepository:
    def __init__(self, connection: Connection):
        self._connection = connection

    def insert_direct(
        self,
        sender_id: int,
        recipient_id: int,
        content: str,
        media_id: int | None,
        created_at: str,
    ) -> WriteResult:
        cursor = self._connection.execute('INSERT INTO messages(sender_id,recipient_id,content,media_id,created_at) VALUES(?,?,?,?,?)', (sender_id, recipient_id, content, media_id, created_at,))
        return WriteResult(cursor.lastrowid, cursor.rowcount)

    def insert_call(self, caller_id: int, callee_id: int, call_id: str,
                    kind: str, status: str, started_at: str, ended_at: str,
                    duration: int, reason: str) -> dict:
        self._connection.execute(
            """INSERT INTO messages(sender_id, recipient_id, content, created_at,
                   call_id, call_kind, call_status, call_started_at, call_duration_seconds, call_reason)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT(call_id) DO NOTHING""",
            (caller_id, callee_id, f"{kind.capitalize()} call", ended_at,
             call_id, kind, status, started_at, duration, reason),
        )
        row = self._connection.execute(MESSAGE_SELECT + " WHERE m.call_id=?", (call_id,)).fetchone()
        return dict(row)

    def call_exists(self, call_id: str) -> bool:
        return self._connection.execute("SELECT 1 FROM messages WHERE call_id=?", (call_id,)).fetchone() is not None

    def insert_group(
        self,
        sender_id: int,
        group_id: int,
        content: str,
        media_id: int | None,
        created_at: str,
    ) -> WriteResult:
        cursor = self._connection.execute('INSERT INTO messages(sender_id,group_id,content,media_id,created_at) VALUES(?,?,?,?,?)', (sender_id, group_id, content, media_id, created_at,))
        return WriteResult(cursor.lastrowid, cursor.rowcount)

    def insert_system(
        self,
        sender_id: int,
        group_id: int,
        content: str,
        is_system: int,
        created_at: str,
    ) -> WriteResult:
        cursor = self._connection.execute("""INSERT INTO messages(sender_id,group_id,content,is_system,created_at)
                   VALUES(?,?,?,?,?)""", (sender_id, group_id, content, is_system, created_at,))
        return WriteResult(cursor.lastrowid, cursor.rowcount)

    def mark_delivered(self, delivered_at: str, message_id: int) -> WriteResult:
        cursor = self._connection.execute('UPDATE messages SET delivered_at=COALESCE(delivered_at, ?) WHERE id=?', (delivered_at, message_id,))
        return WriteResult(cursor.lastrowid, cursor.rowcount)

    def mark_seen(
        self,
        seen_at: str,
        sender_id: int,
        recipient_id: int,
        latest_id: int,
    ) -> WriteResult:
        cursor = self._connection.execute("""UPDATE messages
                   SET delivered_at=COALESCE(delivered_at, ?), seen_at=COALESCE(seen_at, ?)
                   WHERE group_id IS NULL AND sender_id=? AND recipient_id=? AND id<=?""", (seen_at, seen_at, sender_id, recipient_id, latest_id))
        return WriteResult(cursor.lastrowid, cursor.rowcount)

    def deliver_pending(self, delivered_at: str, recipient_id: int) -> WriteResult:
        cursor = self._connection.execute("""UPDATE messages SET delivered_at=?
                   WHERE group_id IS NULL AND recipient_id=? AND delivered_at IS NULL""", (delivered_at, recipient_id,))
        return WriteResult(cursor.lastrowid, cursor.rowcount)

    def conversations(self, user_id: int) -> list[dict]:
        cursor = self._connection.execute("""SELECT u.id, u.username, u.profile_media_id, u.last_seen,
                      'connected' AS connection_status, MAX(m.id) AS latest_message_id,
                      SUM(CASE WHEN m.sender_id=u.id AND m.seen_at IS NULL
                               AND m.call_status='missed' THEN 1 ELSE 0 END) AS unread_missed_calls
               FROM users u
               JOIN connections c ON c.status='accepted' AND (
                 (c.user_one_id=? AND c.user_two_id=u.id) OR
                 (c.user_two_id=? AND c.user_one_id=u.id)
               )
               JOIN messages m ON m.group_id IS NULL AND (
                   (m.sender_id=? AND m.recipient_id=u.id) OR
                   (m.recipient_id=? AND m.sender_id=u.id)
               )
               WHERE u.id != ?
               GROUP BY u.id, u.username, u.profile_media_id, u.last_seen
               ORDER BY latest_message_id DESC""", (user_id, user_id, user_id, user_id, user_id))
        return [dict(row) for row in cursor.fetchall()]

    def direct_history(self, user_id: int, peer_id: int, after_id: int, limit: int) -> list[dict]:
        cursor = self._connection.execute(MESSAGE_SELECT + """ WHERE m.id>? AND m.group_id IS NULL AND
            ((m.sender_id=? AND m.recipient_id=?) OR (m.sender_id=? AND m.recipient_id=?))
            ORDER BY m.id ASC LIMIT ?""", (after_id, user_id, peer_id, peer_id, user_id, limit))
        return [dict(row) for row in cursor.fetchall()]

    def get(self, message_id: int) -> dict | None:
        cursor = self._connection.execute(MESSAGE_SELECT + ' WHERE m.id=?', (message_id,))
        row = cursor.fetchone()
        return dict(row) if row is not None else None

    def group_history(self, group_id: int, after_id: int, limit: int) -> list[dict]:
        cursor = self._connection.execute(MESSAGE_SELECT + ' WHERE m.group_id=? AND m.id>? ORDER BY m.id ASC LIMIT ?', (group_id, after_id, limit,))
        return [dict(row) for row in cursor.fetchall()]

    def latest_direct(self, sender_id: int, recipient_id: int) -> dict | None:
        cursor = self._connection.execute("""SELECT MAX(id) latest_id FROM messages
               WHERE group_id IS NULL AND sender_id=? AND recipient_id=?""", (sender_id, recipient_id,))
        row = cursor.fetchone()
        return dict(row) if row is not None else None

    def pending_receipts(self, recipient_id: int) -> list[dict]:
        cursor = self._connection.execute("""SELECT sender_id, MAX(id) up_to_id FROM messages
                   WHERE group_id IS NULL AND recipient_id=? AND delivered_at IS NULL
                   GROUP BY sender_id""", (recipient_id,))
        return [dict(row) for row in cursor.fetchall()]

    def delete_for_user(self, user_id: int) -> WriteResult:
        cursor = self._connection.execute('DELETE FROM messages WHERE sender_id=? OR recipient_id=?', (user_id, user_id))
        return WriteResult(cursor.lastrowid, cursor.rowcount)

    def delete_empty_media(self, media_ids: list[int]) -> WriteResult:
        if not media_ids:
            return WriteResult(None, 0)
        placeholders = ",".join("?" for _ in media_ids)
        cursor = self._connection.execute(f'DELETE FROM messages WHERE media_id IN ({placeholders}) AND length(content)=0', media_ids)
        return WriteResult(cursor.lastrowid, cursor.rowcount)

    def clear_media(self, media_ids: list[int]) -> WriteResult:
        if not media_ids:
            return WriteResult(None, 0)
        placeholders = ",".join("?" for _ in media_ids)
        cursor = self._connection.execute(f'UPDATE messages SET media_id=NULL WHERE media_id IN ({placeholders})', media_ids)
        return WriteResult(cursor.lastrowid, cursor.rowcount)