/**
 * concurrency.test.js — exactly one table free, two simultaneous POSTs: only
 * one 201, one 409, and exactly one row in the DB. The allocate+insert runs
 * inside withImmediateTransaction() (BEGIN IMMEDIATE), so a double booking
 * is impossible even under true parallelism.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { nextOpenSlot, reservationBody, startTestServer } from './helpers.js'

test('two simultaneous bookings for the last table — exactly one wins', async () => {
  const t = await startTestServer()
  try {
    // leave exactly ONE active table (a 2-seater)
    t.db.prepare('UPDATE dining_tables SET active = 0').run()
    t.db.prepare('UPDATE dining_tables SET active = 1 WHERE id = 1').run()

    const slot = nextOpenSlot(t.db)
    const url = `${t.baseUrl}/api/public/reservations`
    const body = JSON.stringify(reservationBody(slot, { guests: 2 }))

    const [a, b] = await Promise.all([
      fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body }),
      fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body }),
    ])

    const statuses = [a.status, b.status].sort()
    assert.deepEqual(statuses, [201, 409], `expected one 201 and one 409, got ${statuses}`)

    const created = [a, b].find((r) => r.status === 201)
    const createdBody = await created.json()
    assert.equal(createdBody.status, 'pending')

    const rejected = [a, b].find((r) => r.status === 409)
    const rejectedBody = await rejected.json()
    assert.equal(rejectedBody.error.details.reason, 'full')

    const count = t.db
      .prepare('SELECT COUNT(*) AS c FROM reservations WHERE date = ? AND time = ?')
      .get(slot.date, slot.time).c
    assert.equal(count, 1, 'exactly one row exists in the DB')
  } finally {
    await t.close()
  }
})
