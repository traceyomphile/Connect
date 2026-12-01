
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    date_of_birth TEXT,
    profile_media_id INTEGER REFERENCES media(id),
    time_format TEXT NOT NULL DEFAULT '12',
    created_at TEXT NOT NULL,
    last_seen TEXT
);

CREATE TABLE IF NOT EXISTS groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE,
    description TEXT NOT NULL DEFAULT '',
    creator_id INTEGER NOT NULL REFERENCES users(id),
    profile_media_id INTEGER REFERENCES media(id),
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS group_members (
    group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    joined_at TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'member',
    is_active INTEGER NOT NULL DEFAULT 1,
    left_at TEXT,
    PRIMARY KEY (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS connections (
    user_one_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    user_two_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    requested_by_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
    created_at TEXT NOT NULL,
    responded_at TEXT,
    PRIMARY KEY (user_one_id, user_two_id),
    CHECK (user_one_id < user_two_id),
    CHECK (requested_by_id IN (user_one_id, user_two_id))
);

CREATE TABLE IF NOT EXISTS media (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uploader_id INTEGER NOT NULL REFERENCES users(id),
    filename TEXT NOT NULL,
    stored_name TEXT NOT NULL UNIQUE,
    content_type TEXT NOT NULL,
    size INTEGER NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sender_id INTEGER NOT NULL REFERENCES users(id),
    recipient_id INTEGER REFERENCES users(id),
    group_id INTEGER REFERENCES groups(id) ON DELETE CASCADE,
    content TEXT NOT NULL DEFAULT '',
    media_id INTEGER REFERENCES media(id),
    is_system INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    CHECK ((recipient_id IS NOT NULL) != (group_id IS NOT NULL)),
    CHECK (length(content) > 0 OR media_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_messages_dm
    ON messages(sender_id, recipient_id, id);

CREATE INDEX IF NOT EXISTS idx_messages_group
    ON messages(group_id, id);

CREATE INDEX IF NOT EXISTS idx_group_members_user
    ON group_members(user_id);
    
CREATE INDEX IF NOT EXISTS idx_connections_requested
    ON connections(requested_by_id, status);