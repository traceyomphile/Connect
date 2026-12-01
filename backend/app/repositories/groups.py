# app.repositories.groups.py

from sqlite3 import Connection

from ..ports import WriteResult


class GroupsRepository:
    def __init__(self, connection: Connection):
        self._connection = connection

    def create(self, name: str, creator_id: int, created_at: str) -> WriteResult:
        cursor = self._connection.execute('INSERT INTO groups(name,creator_id,created_at) VALUES(?,?,?)', (name, creator_id, created_at,))
        return WriteResult(cursor.lastrowid, cursor.rowcount)

    def add_initial_members(self, rows: list[tuple[int, int, str, str]]) -> WriteResult:
        cursor = self._connection.executemany('INSERT INTO group_members(group_id,user_id,joined_at,role) VALUES(?,?,?,?)', rows)
        return WriteResult(cursor.lastrowid, cursor.rowcount)

    def update_fields(self, updates: dict[str, object], group_id: int) -> WriteResult:
        allowed = {'profile_media_id', 'description', 'name'}
        if not updates or any(item not in allowed for item in updates):
            raise ValueError("Invalid update fields")
        cursor = self._connection.execute(f"UPDATE groups SET {', '.join(field + '=?' for field in updates)} WHERE id=?", (*updates.values(), group_id,))
        return WriteResult(cursor.lastrowid, cursor.rowcount)

    def deactivate_member(self, left_at: str, group_id: int, user_id: int) -> WriteResult:
        cursor = self._connection.execute("""UPDATE group_members SET is_active=0,left_at=?,role='member'
               WHERE group_id=? AND user_id=?""", (left_at, group_id, user_id,))
        return WriteResult(cursor.lastrowid, cursor.rowcount)

    def remove_active_member(self, left_at: str, group_id: int, user_id: int) -> WriteResult:
        cursor = self._connection.execute("""UPDATE group_members SET is_active=0,left_at=?,role='member'
               WHERE group_id=? AND user_id=? AND is_active=1""", (left_at, group_id, user_id,))
        return WriteResult(cursor.lastrowid, cursor.rowcount)

    def membership(self, group_id: int, user_id: int) -> dict | None:
        cursor = self._connection.execute("""SELECT g.id, g.name, g.description, g.creator_id, g.profile_media_id, g.created_at,
                  gm.role AS member_role
           FROM groups g JOIN group_members gm ON gm.group_id=g.id
           WHERE g.id=? AND gm.user_id=? AND gm.is_active=1""", (group_id, user_id,))
        row = cursor.fetchone()
        return dict(row) if row is not None else None

    def add_member(self, group_id: int, user_id: int, joined_at: str) -> WriteResult:
        cursor = self._connection.execute("""INSERT INTO group_members(group_id,user_id,joined_at,role,is_active,left_at)
                   VALUES(?,?,?,'member',1,NULL)""", (group_id, user_id, joined_at,))
        return WriteResult(cursor.lastrowid, cursor.rowcount)

    def set_role(self, role: str, group_id: int, user_id: int) -> WriteResult:
        cursor = self._connection.execute('UPDATE group_members SET role=? WHERE group_id=? AND user_id=?', (role, group_id, user_id,))
        return WriteResult(cursor.lastrowid, cursor.rowcount)

    def list_for_user(self, user_id: int) -> list[dict]:
        cursor = self._connection.execute("""SELECT g.id,g.name,g.description,g.creator_id,g.profile_media_id,g.created_at,
                      mine.role,COUNT(all_members.user_id) member_count
               FROM groups g
               JOIN group_members mine ON mine.group_id=g.id AND mine.user_id=? AND mine.is_active=1
               JOIN group_members all_members ON all_members.group_id=g.id AND all_members.is_active=1
               GROUP BY g.id ORDER BY g.name""", (user_id,))
        return [dict(row) for row in cursor.fetchall()]

    def name_exists(self, name: str) -> dict | None:
        cursor = self._connection.execute('SELECT 1 FROM groups WHERE name=?', (name,))
        row = cursor.fetchone()
        return dict(row) if row is not None else None

    def summary(self, user_id: int, group_id: int) -> dict | None:
        cursor = self._connection.execute("""SELECT g.id,g.name,g.description,g.creator_id,g.profile_media_id,g.created_at,
                      gm.role,COUNT(active.user_id) member_count
               FROM groups g
               JOIN group_members gm ON gm.group_id=g.id AND gm.user_id=? AND gm.is_active=1
               JOIN group_members active ON active.group_id=g.id AND active.is_active=1
               WHERE g.id=? GROUP BY g.id""", (user_id, group_id,))
        row = cursor.fetchone()
        return dict(row) if row is not None else None

    def list_members(self, group_id: int, creator_id: int) -> list[dict]:
        cursor = self._connection.execute("""SELECT u.id, u.username, u.profile_media_id, u.created_at, u.last_seen,
                      gm.role, gm.joined_at, gm.left_at,
                      CASE WHEN gm.is_active=1 THEN 'current' ELSE 'past' END membership_status
               FROM users u JOIN group_members gm ON gm.user_id=u.id
               WHERE gm.group_id=?
               ORDER BY gm.is_active DESC, CASE WHEN u.id=? THEN 0 ELSE 1 END,
                        CASE WHEN gm.role='admin' THEN 0 ELSE 1 END, u.username""", (group_id, creator_id,))
        return [dict(row) for row in cursor.fetchall()]

    def membership_status(self, group_id: int, user_id: int) -> dict | None:
        cursor = self._connection.execute('SELECT is_active FROM group_members WHERE group_id=? AND user_id=?', (group_id, user_id,))
        row = cursor.fetchone()
        return dict(row) if row is not None else None

    def reactivate_member(self, joined_at: str, group_id: int, user_id: int) -> WriteResult:
        cursor = self._connection.execute("""UPDATE group_members
                   SET joined_at=?,role='member',is_active=1,left_at=NULL
                   WHERE group_id=? AND user_id=?""", (joined_at, group_id, user_id,))
        return WriteResult(cursor.lastrowid, cursor.rowcount)

    def active_role(self, group_id: int, user_id: int) -> dict | None:
        cursor = self._connection.execute("""SELECT role FROM group_members
               WHERE group_id=? AND user_id=? AND is_active=1""", (group_id, user_id,))
        row = cursor.fetchone()
        return dict(row) if row is not None else None

    def name_taken(self, name: str, excluded_id: int) -> dict | None:
        cursor = self._connection.execute('SELECT 1 FROM groups WHERE name=? AND id != ?', (name, excluded_id,))
        row = cursor.fetchone()
        return dict(row) if row is not None else None

    def active_count(self, group_id: int) -> int:
        cursor = self._connection.execute('SELECT COUNT(*) FROM group_members WHERE group_id=? AND is_active=1', (group_id,))
        return cursor.fetchone()[0]

    def active_ids(self, group_id: int) -> list[int]:
        cursor = self._connection.execute('SELECT user_id FROM group_members WHERE group_id=? AND is_active=1', (group_id,))
        return [row[0] for row in cursor.fetchall()]

    def other_active_ids(self, group_id: int, excluded_id: int) -> list[int]:
        cursor = self._connection.execute('SELECT user_id FROM group_members WHERE group_id=? AND is_active=1 AND user_id != ?', (group_id, excluded_id,))
        return [row[0] for row in cursor.fetchall()]

    def clear_profiles(self, media_ids: list[int]) -> WriteResult:
        if not media_ids:
            return WriteResult(None, 0)
        placeholders = ",".join("?" for _ in media_ids)
        cursor = self._connection.execute(f'UPDATE groups SET profile_media_id=NULL WHERE profile_media_id IN ({placeholders})', media_ids)
        return WriteResult(cursor.lastrowid, cursor.rowcount)

    def owned(self, creator_id: int) -> list[dict]:
        cursor = self._connection.execute('SELECT id FROM groups WHERE creator_id=?', (creator_id,))
        return [dict(row) for row in cursor.fetchall()]

    def transfer(self, creator_id: int, group_id: int) -> WriteResult:
        cursor = self._connection.execute('UPDATE groups SET creator_id=? WHERE id=?', (creator_id, group_id,))
        return WriteResult(cursor.lastrowid, cursor.rowcount)

    def promote(self, group_id: int, user_id: int) -> WriteResult:
        cursor = self._connection.execute("UPDATE group_members SET role='admin' WHERE group_id=? AND user_id=?", (group_id, user_id,))
        return WriteResult(cursor.lastrowid, cursor.rowcount)

    def delete(self, group_id: int) -> WriteResult:
        cursor = self._connection.execute('DELETE FROM groups WHERE id=?', (group_id,))
        return WriteResult(cursor.lastrowid, cursor.rowcount)

    def successor(self, group_id: int, excluded_id: int) -> dict | None:
        cursor = self._connection.execute("""SELECT user_id FROM group_members
                   WHERE group_id=? AND user_id != ? AND is_active=1
                   ORDER BY CASE role WHEN 'admin' THEN 0 ELSE 1 END, joined_at, user_id
                   LIMIT 1""", (group_id, excluded_id,))
        row = cursor.fetchone()
        return dict(row) if row is not None else None