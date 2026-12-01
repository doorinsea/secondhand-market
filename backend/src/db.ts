import type { DatabaseSync } from 'node:sqlite'

export function initializeDatabase(db: DatabaseSync) {
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 3000;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      username_key TEXT NOT NULL UNIQUE,
      password_salt TEXT NOT NULL,
      password_hash TEXT NOT NULL
    ) STRICT;

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    ) STRICT;

    CREATE INDEX IF NOT EXISTS sessions_by_expiry ON sessions(expires_at);

    CREATE TABLE IF NOT EXISTS items (
      id TEXT PRIMARY KEY,
      seller_id TEXT NOT NULL REFERENCES users(id),
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      price_cents INTEGER NOT NULL CHECK (price_cents > 0),
      category TEXT NOT NULL CHECK (category IN ('life', 'digital', 'study', 'other')),
      condition TEXT NOT NULL CHECK (condition IN ('new', 'like-new', 'good', 'fair')),
      images_json TEXT NOT NULL,
      cover TEXT NOT NULL,
      contact TEXT,
      likes INTEGER NOT NULL DEFAULT 0 CHECK (likes >= 0),
      status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'reserved', 'sold')),
      created_at INTEGER NOT NULL
    ) STRICT;

    CREATE INDEX IF NOT EXISTS items_by_seller ON items(seller_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL REFERENCES items(id),
      buyer_id TEXT NOT NULL REFERENCES users(id),
      seller_id TEXT NOT NULL REFERENCES users(id),
      price_cents INTEGER NOT NULL CHECK (price_cents > 0),
      status TEXT NOT NULL CHECK (status IN ('pending', 'completed', 'cancelled')),
      buyer_confirmed_at INTEGER,
      seller_confirmed_at INTEGER,
      created_at INTEGER NOT NULL,
      completed_at INTEGER,
      cancelled_at INTEGER,
      cancelled_by TEXT REFERENCES users(id),
      CHECK (buyer_id <> seller_id)
    ) STRICT;
    CREATE UNIQUE INDEX IF NOT EXISTS one_active_order_per_item
      ON orders(item_id) WHERE status IN ('pending', 'completed');
    CREATE INDEX IF NOT EXISTS orders_by_buyer ON orders(buyer_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS orders_by_seller ON orders(seller_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL REFERENCES items(id),
      buyer_id TEXT NOT NULL REFERENCES users(id),
      seller_id TEXT NOT NULL REFERENCES users(id),
      buyer_read_id INTEGER NOT NULL DEFAULT 0,
      seller_read_id INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      UNIQUE (item_id, buyer_id),
      CHECK (buyer_id <> seller_id)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS conversations_by_seller ON conversations(seller_id);
    CREATE INDEX IF NOT EXISTS conversations_by_buyer ON conversations(buyer_id);

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversation_id TEXT NOT NULL REFERENCES conversations(id),
      sender_id TEXT NOT NULL REFERENCES users(id),
      text TEXT NOT NULL,
      created_at INTEGER NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS messages_by_conversation ON messages(conversation_id, id);

    CREATE TABLE IF NOT EXISTS reviews (
      order_id TEXT NOT NULL REFERENCES orders(id),
      reviewer_id TEXT NOT NULL REFERENCES users(id),
      recipient_id TEXT NOT NULL REFERENCES users(id),
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      content TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (order_id, reviewer_id),
      CHECK (reviewer_id <> recipient_id)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS reviews_by_recipient ON reviews(recipient_id, created_at DESC);
  `)

  db.function('fold_case', { deterministic: true }, (text) =>
    typeof text === 'string' ? text.toLowerCase() : '',
  )
}

export function inTransaction<T>(db: DatabaseSync, run: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = run()
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}
