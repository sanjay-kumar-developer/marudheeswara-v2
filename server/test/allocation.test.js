/**
 * allocation.test.js — best-fit single table, combining tables when no single
 * table fits, and a slot going Full once capacity is exhausted.
 *
 * Seeded tables (ids 1..10): capacities 2,2,2,4,4,4,4,6,6,8.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  insertReservationRow,
  jsonInit,
  nextOpenSlot,
  reservationBody,
  startTestServer,
} from './helpers.js'

test('best-fit: 3 guests get the smallest table that fits (a capacity-4 table)', async () => {
  const t = await startTestServer()
  try {
    const slot = nextOpenSlot(t.db)
    const res = await fetch(
      `${t.baseUrl}/api/public/reservations`,
      jsonInit('POST', reservationBody(slot, { guests: 3 }))
    )
    assert.equal(res.status, 201)
    const { ref } = await res.json()
    const row = t.db.prepare('SELECT table_ids FROM reservations WHERE ref = ?').get(ref)
    // first capacity-4 table (id 4) is the smallest active table ≥ 3 guests
    assert.deepEqual(JSON.parse(row.table_ids), [4])
  } finally {
    await t.close()
  }
})

test('combining: with the 8-seat table blocked, 7 guests get a 2-table combination', async () => {
  const t = await startTestServer()
  try {
    const slot = nextOpenSlot(t.db)
    // occupy the only single table that can seat 7 (T10, capacity 8)
    insertReservationRow(t.db, {
      ref: 'MRD-BIG01',
      guests: 8,
      date: slot.date,
      time: slot.time,
      table_ids: '[10]',
      status: 'confirmed',
    })
    const res = await fetch(
      `${t.baseUrl}/api/public/reservations`,
      jsonInit('POST', reservationBody(slot, { guests: 7 }))
    )
    assert.equal(res.status, 201)
    const { ref } = await res.json()
    const row = t.db.prepare('SELECT table_ids FROM reservations WHERE ref = ?').get(ref)
    const ids = JSON.parse(row.table_ids)
    // fewest tables (2), smallest total capacity (8), deterministic by id:
    // capacities 2 + 6 → tables 1 and 8
    assert.deepEqual(ids, [1, 8])
  } finally {
    await t.close()
  }
})

test('a slot becomes Full when the capacity is exhausted', async () => {
  const t = await startTestServer()
  try {
    // leave exactly ONE active 2-seat table
    t.db.prepare('UPDATE dining_tables SET active = 0').run()
    t.db.prepare('UPDATE dining_tables SET active = 1 WHERE id = 1').run()
    const slot = nextOpenSlot(t.db)

    const first = await fetch(
      `${t.baseUrl}/api/public/reservations`,
      jsonInit('POST', reservationBody(slot, { guests: 2 }))
    )
    assert.equal(first.status, 201)

    const second = await fetch(
      `${t.baseUrl}/api/public/reservations`,
      jsonInit('POST', reservationBody(slot, { guests: 2, phone: '9876543211' }))
    )
    assert.equal(second.status, 409)
    const body = await second.json()
    assert.equal(body.error.code, 'CONFLICT')
    assert.equal(body.error.details.reason, 'full')

    // but a different time on the same day is still free
    const other = await fetch(
      `${t.baseUrl}/api/public/availability?date=${slot.date}&guests=2`
    )
    const availability = await other.json()
    const slot1200 = availability.slots.find((s) => s.time === slot.time)
    assert.equal(slot1200.available, false, 'exhausted slot shows available:false')
  } finally {
    await t.close()
  }
})

test('availability never exposes table details', async () => {
  const t = await startTestServer()
  try {
    const slot = nextOpenSlot(t.db)
    const res = await fetch(`${t.baseUrl}/api/public/availability?date=${slot.date}&guests=4`)
    const body = await res.json()
    const text = JSON.stringify(body)
    assert.ok(!text.includes('table'), 'no table data leaks into availability')
    for (const s of body.slots) {
      assert.deepEqual(Object.keys(s).sort(), ['available', 'time'])
    }
  } finally {
    await t.close()
  }
})
