# app.repositories.connections.py

from sqlite3 import Connection

from ..ports import WriteResult

class ConnectionsRepository:
    def __init__(self, connection: Connection):
        self._connection = connection

    def save_request(
        self,
        first_id: int,
        second_id: int,
        requester_id: int,
        created_at: str,
    ) -> WriteResult:
        cursor = self._connection.execute("""INSERT INTO connections(user_one_id,user_two_id,requested_by_id,status,created_at,responded_at)
               VALUES(?,?,?,'pending',?,NULL)
               ON CONFLICT(user_one_id,user_two_id) DO UPDATE SET
                 requested_by_id=excluded.requested_by_id,
                 status='pending',created_at=excluded.created_at,responded_at=NULL""", (first_id, second_id, requester_id, created_at,))
        return WriteResult(cursor.lastrowid, cursor.rowcount)

    def respond(self, status: str, responded_at: str, first_id: int, second_id: int) -> WriteResult:
        cursor = self._connection.execute("""UPDATE connections SET status=?,responded_at=?
               WHERE user_one_id=? AND user_two_id=?""", (status, responded_at, first_id, second_id,))
        return WriteResult(cursor.lastrowid, cursor.rowcount)

    def accepted(self, first_id: int, second_id: int) -> dict | None:
        cursor = self._connection.execute("""SELECT 1 FROM connections
           WHERE user_one_id=? AND user_two_id=? AND status='accepted'""", (first_id, second_id,))
        row = cursor.fetchone()
        return dict(row) if row is not None else None

    def incoming(self, user_id: int) -> list[dict]:
        cursor = self._connection.execute("""SELECT requester.id, requester.username, requester.profile_media_id,
                      requester.last_seen, c.created_at
               FROM connections c
               JOIN users requester ON requester.id=c.requested_by_id
               WHERE c.status='pending' AND c.requested_by_id != ?
                 AND (c.user_one_id=? OR c.user_two_id=?)
               ORDER BY c.created_at DESC""", (user_id, user_id, user_id))
        return [dict(row) for row in cursor.fetchall()]

    def find(self, first_id: int, second_id: int) -> dict | None:
        cursor = self._connection.execute('SELECT status,requested_by_id FROM connections WHERE user_one_id=? AND user_two_id=?', (first_id, second_id,))
        row = cursor.fetchone()
        return dict(row) if row is not None else None

    def pending(self, first_id: int, second_id: int, requester_id: int) -> dict | None:
        cursor = self._connection.execute("""SELECT 1 FROM connections
               WHERE user_one_id=? AND user_two_id=? AND requested_by_id=? AND status='pending'""", (first_id, second_id, requester_id,))
        row = cursor.fetchone()
        return dict(row) if row is not None else None

    
    def contacts(self, user_id: int) -> list[dict]:
        cursor = self._connection.execute("""
            SELECT
                u.id,
                u.username,
                u.profile_media_id,
                u.last_seen,
                'connected' AS connection_status
            FROM connections c
            JOIN users u ON (
                (c.user_one_id = ? AND u.id = c.user_two_id)
                OR
                (c.user_two_id = ? AND u.id = c.user_one_id)
            )
            WHERE c.status = 'accepted'
            AND u.id != ?
            ORDER BY u.username
        """, (user_id, user_id, user_id))

        return [dict(row) for row in cursor.fetchall()]
