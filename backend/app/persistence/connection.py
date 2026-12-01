# app.persistence.connection.py

from contextlib import contextmanager
import sqlite3
import threading

from ..config import settings


write_lock = threading.RLock()

def connect() -> sqlite3.Connection:
    settings.database_path.parent.mkdir(parents=True, exist_ok=True)
    
    connection = sqlite3.connect(
        settings.database_path, 
        timeout=15, 
        check_same_thread=False
    )

    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys=ON")
    connection.execute("PRAGMA journal_mode=WAL")
    connection.execute("PRAGMA busy_timeout=15000")

    return connection


@contextmanager
def database():
    connection = connect()
    try:
        yield connection
    finally:
        connection.close()