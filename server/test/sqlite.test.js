import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDb, withImmediateTransaction, getSettings } from '../src/db.js'
import { seedDatabase } from '../seed.js'

test('built-in SQLite preserves WAL, foreign keys and busy timeout', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mrw-sqlite-'))
  const db = openDb(join(dir, 'test.db'))
  try {
    assert.equal(db.prepare('PRAGMA journal_mode').get().journal_mode, 'wal')
    assert.equal(db.prepare('PRAGMA synchronous').get().synchronous, 1)
    assert.equal(db.prepare('PRAGMA foreign_keys').get().foreign_keys, 1)
    assert.equal(db.prepare('PRAGMA busy_timeout').get().timeout, 5000)
  } finally {
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('immediate transaction rolls back all writes on failure and permits subsequent writes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mrw-sqlite-'))
  const db = openDb(join(dir, 'test.db'))
  try {
    const insert = db.prepare('INSERT INTO settings(key, value) VALUES (@key, @value)')
    assert.throws(() => withImmediateTransaction(db, () => {
      insert.run({ key: 'test', value: '1' })
      insert.run({ key: 'test', value: '2' })
    }), { code: 'ERR_SQLITE_ERROR', errcode: 1555 })
    assert.equal(db.prepare('SELECT COUNT(*) AS c FROM settings').get().c, 0)
    assert.equal(db.isTransaction, false)
    const result = withImmediateTransaction(db, () => {
      insert.run({ key: 'test', value: '3' })
      return 42
    })
    assert.equal(result, 42)
    assert.equal(db.prepare('SELECT value FROM settings WHERE key = ?').get('test').value, '3')
  } finally {
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('seed is idempotent and edited settings survive closing and reopening SQLite', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mrw-sqlite-'))
  const path = join(dir, 'test.db')
  let db = openDb(path)
  try {
    const original = seedDatabase(db)
    assert.equal(original.tables, 10)
    assert.ok(original.menuItems > 0)
    db.prepare('UPDATE settings SET value = ? WHERE key = ?').run('false', 'bookingsOpen')
    db.close()
    db = openDb(path)
    assert.deepEqual(seedDatabase(db), original)
    assert.equal(getSettings(db).bookingsOpen, false)
  } finally {
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('reservation reference UNIQUE constraint uses the node:sqlite error code', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mrw-sqlite-'))
  const db = openDb(join(dir, 'test.db'))
  try {
    const insert = db.prepare(`INSERT INTO reservations
      (ref, name, phone, guests, date, time, status, created_at, updated_at)
      VALUES ('MRD-TEST01', 'Test', '9999999999', 2, '2026-01-01', '12:00', 'pending', 'now', 'now')`)
    insert.run()
    assert.throws(() => insert.run(), { code: 'ERR_SQLITE_ERROR', errcode: 2067 })
  } finally {
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
