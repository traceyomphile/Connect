# app.repositories.users.py

from sqlite3 import Connection

from ..ports import WriteResult


class UsersRepository:
    def __init__(self, connection: Connection):
        self._connection = connection

    def touch(self, last_seen: str, user_id: int) -> WriteResult:
        cursor = self._connection.execute('UPDATE users SET last_seen=? WHERE id=?', (last_seen, user_id,))
        return WriteResult(cursor.lastrowid, cursor.rowcount)

    def update_password(self, password_hash: str, user_id: int) -> WriteResult:
        cursor = self._connection.execute('UPDATE users SET password_hash=? WHERE id=?', (password_hash, user_id,))
        return WriteResult(cursor.lastrowid, cursor.rowcount)

    def delete(self, user_id: int) -> WriteResult:
        cursor = self._connection.execute('DELETE FROM users WHERE id=?', (user_id,))
        return WriteResult(cursor.lastrowid, cursor.rowcount)

    def update_fields(self, updates: dict[str, object], user_id: int) -> WriteResult:
        allowed = {'date_of_birth', 'profile_media_id', 'username', 'time_format'}
        if not updates or any(item not in allowed for item in updates):
            raise ValueError("Invalid update fields")
        cursor = self._connection.execute(f"UPDATE users SET {', '.join(field + '=?' for field in updates)} WHERE id=?", (*updates.values(), user_id,))
        return WriteResult(cursor.lastrowid, cursor.rowcount)

    def clear_profiles(self, media_ids: list[int]) -> WriteResult:
        if not media_ids:
            return WriteResult(None, 0)
        placeholders = ",".join("?" for _ in media_ids)
        cursor = self._connection.execute(f'UPDATE users SET profile_media_id=NULL WHERE profile_media_id IN ({placeholders})', media_ids)
        return WriteResult(cursor.lastrowid, cursor.rowcount)

    def search(self, user_id: int, search: str) -> list[dict]:
        cursor = self._connection.execute("""SELECT u.id,u.username,u.profile_media_id,u.last_seen,
                      CASE
                        WHEN c.status='accepted' THEN 'connected'
                        WHEN c.status='pending' AND c.requested_by_id=? THEN 'pending_outgoing'
                        WHEN c.status='pending' THEN 'pending_incoming'
                        ELSE 'none'
                      END AS connection_status
               FROM users u
               LEFT JOIN connections c ON
                 (c.user_one_id=? AND c.user_two_id=u.id) OR
                 (c.user_two_id=? AND c.user_one_id=u.id)
               WHERE u.id != ? AND u.username LIKE ?
               ORDER BY u.username LIMIT 100""", (user_id, user_id, user_id, user_id, f"%{search}%"))
        return [dict(row) for row in cursor.fetchall()]

    def password(self, user_id: int) -> dict | None:
        cursor = self._connection.execute('SELECT password_hash FROM users WHERE id=?', (user_id,))
        row = cursor.fetchone()
        return dict(row) if row is not None else None

    def get(self, user_id: int) -> dict | None:
        cursor = self._connection.execute("""SELECT id,username,date_of_birth,profile_media_id,time_format,created_at,last_seen
               FROM users WHERE id=?""", (user_id,))
        row = cursor.fetchone()
        return dict(row) if row is not None else None

    def username_taken(self, username: str, excluded_id: int) -> dict | None:
        cursor = self._connection.execute('SELECT 1 FROM users WHERE username=? AND id != ?', (username, excluded_id,))
        row = cursor.fetchone()
        return dict(row) if row is not None else None

    def create(self, username: str, password_hash: str, created_at: str) -> WriteResult:
        cursor = self._connection.execute('INSERT INTO users(username,password_hash,created_at) VALUES(?,?,?)', (username, password_hash, created_at,))
        return WriteResult(cursor.lastrowid, cursor.rowcount)

    def credentials(self, username: str) -> dict | None:
        cursor = self._connection.execute("""SELECT id,username,password_hash,date_of_birth,profile_media_id,time_format,created_at,last_seen
               FROM users WHERE username=?""", (username,))
        row = cursor.fetchone()
        return dict(row) if row is not None else None

    def by_username(self, username: str) -> dict | None:
        row = self._connection.execute(
            "SELECT id, username, created_at, last_seen FROM users WHERE username=?", (username,)
        ).fetchone()
        return dict(row) if row is not None else None