// ============================================================
//  so-lo-chat — Database (SQLite via better-sqlite3)
//  9 Tables: users, conversations, participants,
//            messages, message_status, contacts,
//            statuses, calls, wallet_transactions
// ============================================================
const Database = require('better-sqlite3');
const path     = require('path');
const fs       = require('fs');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '../../data/solo_chat.db');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);

// Enable WAL mode for better concurrent performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('synchronous = NORMAL');

// ── SCHEMA ──
db.exec(`
  -- 1. Users
  CREATE TABLE IF NOT EXISTS users (
    id          TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
    username    TEXT UNIQUE NOT NULL COLLATE NOCASE,
    display_name TEXT NOT NULL,
    email       TEXT UNIQUE,
    phone       TEXT UNIQUE,
    password_hash TEXT NOT NULL,
    avatar_url  TEXT,
    status_text TEXT DEFAULT '',
    is_online   INTEGER DEFAULT 0,
    last_seen   INTEGER DEFAULT (unixepoch()),
    is_verified INTEGER DEFAULT 0,
    is_blocked  INTEGER DEFAULT 0,
    color       TEXT DEFAULT '#6c47ff',
    language    TEXT DEFAULT 'ar',
    theme       TEXT DEFAULT 'dark',
    created_at  INTEGER DEFAULT (unixepoch()),
    updated_at  INTEGER DEFAULT (unixepoch())
  );

  -- 2. Conversations
  CREATE TABLE IF NOT EXISTS conversations (
    id          TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
    type        TEXT NOT NULL CHECK(type IN ('direct','group')),
    name        TEXT,
    avatar_url  TEXT,
    color       TEXT DEFAULT '#6c47ff',
    description TEXT,
    created_by  TEXT REFERENCES users(id),
    is_archived INTEGER DEFAULT 0,
    last_message_at INTEGER DEFAULT (unixepoch()),
    created_at  INTEGER DEFAULT (unixepoch()),
    updated_at  INTEGER DEFAULT (unixepoch())
  );

  -- 3. Conversation Participants
  CREATE TABLE IF NOT EXISTS conversation_participants (
    id              TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role            TEXT DEFAULT 'member' CHECK(role IN ('admin','member')),
    is_muted        INTEGER DEFAULT 0,
    is_pinned       INTEGER DEFAULT 0,
    is_starred      INTEGER DEFAULT 0,
    unread_count    INTEGER DEFAULT 0,
    joined_at       INTEGER DEFAULT (unixepoch()),
    UNIQUE(conversation_id, user_id)
  );

  -- 4. Messages
  CREATE TABLE IF NOT EXISTS messages (
    id              TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    sender_id       TEXT NOT NULL REFERENCES users(id),
    type            TEXT NOT NULL DEFAULT 'text'
                    CHECK(type IN ('text','image','video','audio','file','location','call','transfer','system')),
    content         TEXT,
    media_url       TEXT,
    media_size      INTEGER,
    media_name      TEXT,
    media_duration  INTEGER,
    reply_to_id     TEXT REFERENCES messages(id),
    is_forwarded    INTEGER DEFAULT 0,
    is_deleted      INTEGER DEFAULT 0,
    is_starred      INTEGER DEFAULT 0,
    reactions       TEXT DEFAULT '{}',
    transfer_amount REAL,
    transfer_currency TEXT,
    transfer_note   TEXT,
    call_type       TEXT,
    call_duration   INTEGER,
    call_missed     INTEGER DEFAULT 0,
    lat             REAL,
    lng             REAL,
    created_at      INTEGER DEFAULT (unixepoch()),
    edited_at       INTEGER
  );

  -- 5. Message Status (read receipts)
  CREATE TABLE IF NOT EXISTS message_status (
    id          TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
    message_id  TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
    user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status      TEXT NOT NULL DEFAULT 'sent' CHECK(status IN ('sent','delivered','read')),
    updated_at  INTEGER DEFAULT (unixepoch()),
    UNIQUE(message_id, user_id)
  );

  -- 6. Contacts
  CREATE TABLE IF NOT EXISTS contacts (
    id          TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
    owner_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    contact_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    nickname    TEXT,
    is_blocked  INTEGER DEFAULT 0,
    is_favorite INTEGER DEFAULT 0,
    created_at  INTEGER DEFAULT (unixepoch()),
    UNIQUE(owner_id, contact_id)
  );

  -- 7. Statuses (Stories)
  CREATE TABLE IF NOT EXISTS statuses (
    id          TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
    user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type        TEXT DEFAULT 'text' CHECK(type IN ('text','image','video')),
    content     TEXT,
    media_url   TEXT,
    bg_color    TEXT DEFAULT '#6c47ff',
    views       INTEGER DEFAULT 0,
    expires_at  INTEGER DEFAULT (unixepoch() + 86400),
    created_at  INTEGER DEFAULT (unixepoch())
  );

  -- 8. Calls
  CREATE TABLE IF NOT EXISTS calls (
    id              TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
    caller_id       TEXT NOT NULL REFERENCES users(id),
    callee_id       TEXT NOT NULL REFERENCES users(id),
    type            TEXT NOT NULL CHECK(type IN ('voice','video')),
    status          TEXT DEFAULT 'ended' CHECK(status IN ('ringing','active','ended','missed','declined')),
    started_at      INTEGER DEFAULT (unixepoch()),
    ended_at        INTEGER,
    duration        INTEGER DEFAULT 0
  );

  -- 9. Wallet Transactions
  CREATE TABLE IF NOT EXISTS wallet_transactions (
    id              TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
    from_user_id    TEXT REFERENCES users(id),
    to_user_id      TEXT NOT NULL REFERENCES users(id),
    amount          REAL NOT NULL CHECK(amount > 0),
    currency        TEXT DEFAULT 'USD',
    type            TEXT DEFAULT 'transfer' CHECK(type IN ('transfer','topup','withdrawal','refund')),
    status          TEXT DEFAULT 'completed' CHECK(status IN ('pending','completed','failed','refunded')),
    note            TEXT,
    message_id      TEXT REFERENCES messages(id),
    created_at      INTEGER DEFAULT (unixepoch())
  );

  -- 10. User Settings
  CREATE TABLE IF NOT EXISTS user_settings (
    user_id             TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    notifications       INTEGER DEFAULT 1,
    read_receipts       INTEGER DEFAULT 1,
    last_seen_visible   INTEGER DEFAULT 1,
    online_visible      INTEGER DEFAULT 1,
    profile_photo_visible TEXT DEFAULT 'everyone',
    two_factor_enabled  INTEGER DEFAULT 0,
    wallet_balance      REAL DEFAULT 0.0,
    updated_at          INTEGER DEFAULT (unixepoch())
  );

  -- 11. Mini-App Registry
  CREATE TABLE IF NOT EXISTS mini_apps (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    description TEXT,
    icon        TEXT,
    url         TEXT NOT NULL,
    developer   TEXT,
    category    TEXT,
    is_featured INTEGER DEFAULT 0,
    is_active   INTEGER DEFAULT 1,
    install_count INTEGER DEFAULT 0,
    rating      REAL DEFAULT 0.0,
    created_at  INTEGER DEFAULT (unixepoch())
  );

  -- INDEXES for performance
  CREATE INDEX IF NOT EXISTS idx_messages_conv    ON messages(conversation_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_messages_sender  ON messages(sender_id);
  CREATE INDEX IF NOT EXISTS idx_msg_status_msg   ON message_status(message_id);
  CREATE INDEX IF NOT EXISTS idx_participants_user ON conversation_participants(user_id);
  CREATE INDEX IF NOT EXISTS idx_participants_conv ON conversation_participants(conversation_id);
  CREATE INDEX IF NOT EXISTS idx_contacts_owner   ON contacts(owner_id);
  CREATE INDEX IF NOT EXISTS idx_wallet_from      ON wallet_transactions(from_user_id);
  CREATE INDEX IF NOT EXISTS idx_wallet_to        ON wallet_transactions(to_user_id);
  CREATE INDEX IF NOT EXISTS idx_statuses_user    ON statuses(user_id, expires_at);
  CREATE INDEX IF NOT EXISTS idx_users_username   ON users(username);
`);

console.log('✅ Database initialized with 11 tables');
module.exports = db;
