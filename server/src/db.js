/**
 * db.js — node:sqlite bootstrap: WAL mode, schema creation (idempotent),
 * settings access. All SQL goes through prepared statements (parameterised).
 */
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

/** server/ — relative DB_PATH values are anchored here, never to CWD. */
export const serverRoot = path.resolve(import.meta.dirname, '..')

/** Resolve a DB path (absolute paths pass through untouched). */
export function resolveDbPath(dbPath) {
  return path.isAbsolute(dbPath) ? dbPath : path.resolve(serverRoot, dbPath)
}

/** The DB file plus its WAL/SHM sidecar files (used by seed --fresh). */
export function dbFilePaths(dbPath) {
  return [dbPath, `${dbPath}-wal`, `${dbPath}-shm`]
}

/**
 * Fallback settings (also the SAMPLE seed values — keep in sync with seed.js).
 * The opening hours below are SAMPLE data: Monday closed, Tuesday–Sunday
 * lunch 12:00–14:30 and dinner 19:00–22:00.
 */
export const DEFAULT_SETTINGS = {
  hours: {
    '0': { closed: false, windows: [{ open: '12:00', close: '14:30' }, { open: '19:00', close: '22:00' }] },
    '1': { closed: true, windows: [] },
    '2': { closed: false, windows: [{ open: '12:00', close: '14:30' }, { open: '19:00', close: '22:00' }] },
    '3': { closed: false, windows: [{ open: '12:00', close: '14:30' }, { open: '19:00', close: '22:00' }] },
    '4': { closed: false, windows: [{ open: '12:00', close: '14:30' }, { open: '19:00', close: '22:00' }] },
    '5': { closed: false, windows: [{ open: '12:00', close: '14:30' }, { open: '19:00', close: '22:00' }] },
    '6': { closed: false, windows: [{ open: '12:00', close: '14:30' }, { open: '19:00', close: '22:00' }] },
  },
  slotInterval: 30,
  diningDuration: 90,
  lastSeatingBuffer: 30,
  maxPartySize: 12,
  bookingWindowDays: 14,
  bookingsOpen: true,
  showPrices: false,
  contact: { whatsapp: '', phone: '', address: '', directions: '' },
  social: { instagram: '', facebook: '', youtube: '', x: '', maps: '' },
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS dining_tables (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  label TEXT NOT NULL,
  capacity INTEGER NOT NULL,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS reservations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ref TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  guests INTEGER NOT NULL,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending','confirmed','seated','completed','cancelled','no_show')),
  table_ids TEXT NOT NULL DEFAULT '[]',
  source TEXT NOT NULL DEFAULT 'web' CHECK (source IN ('web','manual','whatsapp')),
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_reservations_date ON reservations (date);
CREATE INDEX IF NOT EXISTS idx_reservations_ref ON reservations (ref);

-- A retry key is committed atomically with its allocated reservation.
CREATE TABLE IF NOT EXISTS reservation_requests (
  request_id TEXT PRIMARY KEY,
  reservation_id INTEGER NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
  fingerprint TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS menu_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL,
  name_en TEXT NOT NULL,
  name_ta TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  description_ta TEXT NOT NULL DEFAULT '',
  era TEXT NOT NULL DEFAULT 'traditional' CHECK (era IN ('traditional','contemporary')),
  veg INTEGER NOT NULL DEFAULT 1,
  price INTEGER,
  available INTEGER NOT NULL DEFAULT 0,
  featured INTEGER NOT NULL DEFAULT 0,
  image TEXT NOT NULL DEFAULT '',
  sort INTEGER NOT NULL DEFAULT 0,
  sample INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_menu_items_category ON menu_items (category, sort);

CREATE TABLE IF NOT EXISTS guest_reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  author TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
  text_en TEXT NOT NULL,
  text_ta TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL CHECK(source IN ('district','website','direct','external')),
  source_url TEXT NOT NULL DEFAULT '',
  is_summary INTEGER NOT NULL DEFAULT 0,
  published INTEGER NOT NULL DEFAULT 0,
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_meta (
  key TEXT PRIMARY KEY
);

CREATE TABLE IF NOT EXISTS promotions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title_en TEXT NOT NULL,
  title_ta TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  description_ta TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL CHECK(category IN ('event','offer','highlight')),
  kind TEXT NOT NULL DEFAULT '' CHECK(kind IN ('','dish','occasion')),
  image_path TEXT NOT NULL DEFAULT '',
  image_blob BLOB,
  image_mime TEXT NOT NULL DEFAULT '',
  image_revision TEXT NOT NULL DEFAULT '',
  starts_on TEXT NOT NULL DEFAULT '',
  ends_on TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 0,
  sort INTEGER NOT NULL DEFAULT 0,
  sample INTEGER NOT NULL DEFAULT 0
);
`

/** Open (and, if needed, create) the SQLite database with WAL enabled. */
export function openDb(dbPath) {
  fs.mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true })
  const db = new DatabaseSync(dbPath)
  db.exec('PRAGMA journal_mode = WAL')
  db.exec('PRAGMA synchronous = NORMAL')
  db.exec('PRAGMA foreign_keys = ON')
  db.exec('PRAGMA busy_timeout = 5000')
  db.exec(SCHEMA)
  // Additive migration for existing v3 databases; retain every upload and row.
  if (!db.prepare('PRAGMA table_info(promotions)').all().some(c=>c.name==='kind')) {
    db.exec("ALTER TABLE promotions ADD COLUMN kind TEXT NOT NULL DEFAULT '' CHECK(kind IN ('','dish','occasion'))")
  }
  return db
}

/**
 * A synchronous write transaction. Acquire the write lock before reading
 * availability so separate SQLite connections cannot allocate the same table.
 * Roll back both callback failures and commit failures without masking the
 * original error. Never pass an async callback.
 */
export function withImmediateTransaction(db, callback, ...args) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = callback(...args)
    if (result && typeof result.then === 'function') {
      throw new TypeError('SQLite transaction callbacks must be synchronous')
    }
    db.exec('COMMIT')
    return result
  } catch (error) {
    if (db.isTransaction) {
      try {
        db.exec('ROLLBACK')
      } catch (rollbackError) {
        console.error('SQLite rollback failed:', rollbackError)
      }
    }
    throw error
  }
}

/** All settings as an object, JSON-parsed and merged over DEFAULT_SETTINGS. */
export function getSettings(db) {
  const out = {}
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    out[key] = structuredClone(value)
  }
  const rows = db.prepare('SELECT key, value FROM settings').all()
  for (const row of rows) {
    try {
      out[row.key] = JSON.parse(row.value)
    } catch {
      // malformed JSON in the DB — keep the default for this key
    }
  }
  return out
}
