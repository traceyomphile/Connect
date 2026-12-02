# app.persistence.migrations.py

from collections.abc import Callable
from pathlib import Path
import sqlite3

from .connection import database, write_lock


Migration = Callable[[sqlite3.Connection], None]
SCHEMA_PATH = Path(__file__).with_name("schema.sql")


def add_missing_columns(connection: sqlite3.Connection) -> None:
    # Identifiers and SQL declarations below are fixed application constants.
    columns = {
        "messages": {
            "delivered_at": "TEXT",
            "seen_at": "TEXT",
        },
        "users": {
            "date_of_birth": "TEXT",
            "profile_media_id": "INTEGER REFERENCES media(id)",
            "time_format": "TEXT NOT NULL DEFAULT '12'",
        },
        "groups": {
            "description": "TEXT NOT NULL DEFAULT ''",
            "profile_media_id": "INTEGER REFERENCES media(id)",
        },
        "group_members": {
            "role": "TEXT NOT NULL DEFAULT 'member'",
            "is_active": "INTEGER NOT NULL DEFAULT 1",
            "left_at": "TEXT",
        },
    }
    for table, declarations in columns.items():
        existing = {
            row["name"] for row in connection.execute(f"PRAGMA table_info({table})")
        }
        for column, declaration in declarations.items():
            if column not in existing:
                connection.execute(
                    f"ALTER TABLE {table} ADD COLUMN {column} {declaration}"
                )


def assign_creator_admin_roles(connection: sqlite3.Connection) -> None:
    connection.execute(
        """UPDATE group_members SET role='admin'
           WHERE EXISTS (
             SELECT 1 FROM groups g
             WHERE g.id=group_members.group_id AND g.creator_id=group_members.user_id
           )"""
    )


def backfill_accepted_connections(connection: sqlite3.Connection) -> None:
    # Preserve access to direct chats predating connection requests.
    connection.execute(
        """INSERT OR IGNORE INTO connections(
               user_one_id,user_two_id,requested_by_id,status,created_at,responded_at
           )
           SELECT MIN(sender_id,recipient_id), MAX(sender_id,recipient_id),
                  MIN(sender_id,recipient_id), 'accepted', MIN(created_at), MIN(created_at)
           FROM messages
           WHERE group_id IS NULL
           GROUP BY MIN(sender_id,recipient_id), MAX(sender_id,recipient_id)"""
    )


def add_call_history_columns(connection: sqlite3.Connection) -> None:
    columns = {
        "call_id": "TEXT",
        "call_kind": "TEXT",
        "call_status": "TEXT",
        "call_started_at": "TEXT",
        "call_duration_seconds": "INTEGER",
        "call_reason": "TEXT",
    }
    existing = {row["name"] for row in connection.execute("PRAGMA table_info(messages)")}
    for name, declaration in columns.items():
        if name not in existing:
            connection.execute(f"ALTER TABLE messages ADD COLUMN {name} {declaration}")
    connection.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_messages_call_id ON messages(call_id)")


# Append new migrations; do not rename or reorder already deployed migrations.
MIGRATIONS: tuple[tuple[str, Migration], ...] = (
    ("001_add_missing_columns", add_missing_columns),
    ("002_assign_creator_admin_roles", assign_creator_admin_roles),
    ("003_backfill_accepted_connections", backfill_accepted_connections),
    ("004_call_history", add_call_history_columns),
)


def run_migrations(connection: sqlite3.Connection) -> None:
    """Run pending migrations inside the caller's transaction."""
    connection.execute(
        """CREATE TABLE IF NOT EXISTS schema_migrations (
               name TEXT PRIMARY KEY,
               applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
           )"""
    )
    applied = {row["name"] for row in connection.execute("SELECT name FROM schema_migrations")}
    for name, migration in MIGRATIONS:
        if name in applied:
            continue
        migration(connection)
        connection.execute("INSERT INTO schema_migrations(name) VALUES (?)", (name,))


def initialise_database() -> None:
    schema = SCHEMA_PATH.read_text(encoding="utf-8")
    with write_lock, database() as connection:
        try:
            # Fresh connection: start the transaction inside executescript,
            # which otherwise may implicitly commit a pending transaction.
            connection.executescript("BEGIN IMMEDIATE;\n" + schema)
            run_migrations(connection)
            connection.commit()
        except BaseException:
            connection.rollback()
            raise