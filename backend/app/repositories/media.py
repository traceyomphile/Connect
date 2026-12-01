# app.repositories.media.py

from sqlite3 import Connection

from ..ports import WriteResult

class MediaRepository:
    def __init__(self, connection: Connection):
        self._connection = connection

    def insert(
        self,
        uploader_id: int,
        filename: str,
        stored_name: str,
        content_type: str,
        size: int,
        created_at: str,
    ) -> WriteResult:
        cursor = self._connection.execute('INSERT INTO media(uploader_id,filename,stored_name,content_type,size,created_at) VALUES(?,?,?,?,?,?)', (uploader_id, filename, stored_name, content_type, size, created_at,))
        return WriteResult(cursor.lastrowid, cursor.rowcount)

    def get(self, media_id: int) -> dict | None:
        cursor = self._connection.execute('SELECT * FROM media WHERE id=?', (media_id,))
        row = cursor.fetchone()
        return dict(row) if row is not None else None

    def accessible_message(self, media_id: int, user_id: int) -> dict | None:
        cursor = self._connection.execute("""SELECT 1 FROM messages m LEFT JOIN group_members gm ON gm.group_id=m.group_id
               WHERE m.media_id=? AND (
                 m.recipient_id=? OR m.sender_id=? OR (gm.user_id=? AND gm.is_active=1)
               ) LIMIT 1""", (media_id, user_id, user_id, user_id))
        row = cursor.fetchone()
        return dict(row) if row is not None else None

    def accessible_group(self, user_id: int, media_id: int) -> dict | None:
        cursor = self._connection.execute("""SELECT 1 FROM groups g
                   JOIN group_members gm ON gm.group_id=g.id AND gm.user_id=? AND gm.is_active=1
                   WHERE g.profile_media_id=? LIMIT 1""", (user_id, media_id,))
        row = cursor.fetchone()
        return dict(row) if row is not None else None

    def public_profile(self, media_id: int) -> dict | None:
        cursor = self._connection.execute('SELECT 1 FROM users WHERE profile_media_id=? LIMIT 1', (media_id,))
        row = cursor.fetchone()
        return dict(row) if row is not None else None

    def owned(self, media_id: int, uploader_id: int) -> dict | None:
        cursor = self._connection.execute('SELECT 1 FROM media WHERE id=? AND uploader_id=?', (media_id, uploader_id,))
        row = cursor.fetchone()
        return dict(row) if row is not None else None

    def owned_type(self, media_id: int, uploader_id: int) -> dict | None:
        cursor = self._connection.execute('SELECT content_type FROM media WHERE id=? AND uploader_id=?', (media_id, uploader_id,))
        row = cursor.fetchone()
        return dict(row) if row is not None else None

    def delete_owned(self, uploader_id: int) -> WriteResult:
        cursor = self._connection.execute('DELETE FROM media WHERE uploader_id=?', (uploader_id,))
        return WriteResult(cursor.lastrowid, cursor.rowcount)

    def list_owned(self, uploader_id: int) -> list[dict]:
        cursor = self._connection.execute('SELECT id, stored_name FROM media WHERE uploader_id=?', (uploader_id,))
        return [dict(row) for row in cursor.fetchall()]