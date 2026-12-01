# app.persistence.unit_of_work.py

from contextlib import contextmanager, nullcontext
from sqlite3 import Connection
from collections.abc import Iterator

from .connection import database, write_lock
from ..ports import UnitOfWork
from ..repositories.users import UsersRepository
from ..repositories.groups import GroupsRepository
from ..repositories.connections import ConnectionsRepository
from ..repositories.messages import MessagesRepository
from ..repositories.media import MediaRepository


class SQLiteUnitOfWork:
    """Repositories share a connection and a single transaction."""

    def __init__(self, connection: Connection):
        self.users = UsersRepository(connection)
        self.groups = GroupsRepository(connection)
        self.connections = ConnectionsRepository(connection)
        self.messages = MessagesRepository(connection)
        self.media = MediaRepository(connection)


@contextmanager
def transaction(*, write: bool = False) -> Iterator[UnitOfWork]:
    with (write_lock if write else nullcontext()), database() as connection:
        connection.execute("BEGIN IMMEDIATE" if write else "BEGIN")
        try:
            yield SQLiteUnitOfWork(connection)
            connection.commit()
        except BaseException:
            connection.rollback()
            raise