/**
 * reservations.test.js — public reservation validation, booking, lookup by
 * ref + phone last-4, the cancellation rules, and table release after cancel.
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
import { addDays, istDateAndTime, istNowMs, weekdayOf } from '../src/ist.js'

test('validation errors → 400 with VALIDATION_ERROR', async () => {
  const t = await startTestServer()
  try {
    const slot = nextOpenSlot(t.db)
    const base = reservationBody(slot)
    const badBodies = [
      { ...base, phone: '12345' }, // too short / wrong start digit
      { ...base, phone: '0123456789' }, // does not start with 6-9 after stripping
      { ...base, phone: 'abc-def-ghij' },
      { ...base, guests: 0 },
      { ...base, guests: 99 }, // above maxPartySize (12)
      { ...base, date: '15-06-2025' }, // malformed date
      { ...base, date: '2025-02-30' }, // not a real calendar date
      { ...base, time: '25:00' },
      { ...base, name: 'A' }, // too short
    ]
    for (const body of badBodies) {
      const res = await fetch(`${t.baseUrl}/api/public/reservations`, jsonInit('POST', body))
      assert.equal(res.status, 400, `expected 400 for ${JSON.stringify(body)}`)
      const json = await res.json()
      assert.equal(json.error.code, 'VALIDATION_ERROR')
      assert.ok(Array.isArray(json.error.details.issues))
    }
  } finally {
    await t.close()
  }
})

test('a filled honeypot → 400 with a generic message', async () => {
  const t = await startTestServer()
  try {
    const slot = nextOpenSlot(t.db)
    const res = await fetch(
      `${t.baseUrl}/api/public/reservations`,
      jsonInit('POST', reservationBody(slot, { honeypot: 'i am a bot' }))
    )
    assert.equal(res.status, 400)
    const json = await res.json()
    assert.equal(json.error.code, 'VALIDATION_ERROR')
    assert.equal(json.error.message, 'Request could not be processed')
  } finally {
    await t.close()
  }
})

test('an invalid slot (misaligned / closed day / out of window / past) → 409', async () => {
  const t = await startTestServer()
  try {
    const slot = nextOpenSlot(t.db) // e.g. Tuesday 12:00

    const misaligned = await fetch(
      `${t.baseUrl}/api/public/reservations`,
      jsonInit('POST', reservationBody(slot, { time: '12:07' }))
    )
    assert.equal(misaligned.status, 409)
    assert.equal((await misaligned.json()).error.details.reason, 'not_a_valid_slot')

    // Monday is closed in the sample hours — find the next Monday
    let monday = slot.date
    while (weekdayOf(monday) !== 1) monday = addDays(monday, 1)
    const closed = await fetch(
      `${t.baseUrl}/api/public/reservations`,
      jsonInit('POST', reservationBody(slot, { date: monday }))
    )
    assert.equal(closed.status, 409)

    const outOfWindow = await fetch(
      `${t.baseUrl}/api/public/reservations`,
      jsonInit('POST', reservationBody(slot, { date: '2035-01-01' }))
    )
    assert.equal(outOfWindow.status, 409)
    assert.equal((await outOfWindow.json()).error.details.reason, 'outside_booking_window')

    const past = await fetch(
      `${t.baseUrl}/api/public/reservations`,
      jsonInit('POST', reservationBody(slot, { date: '2020-01-01' }))
    )
    assert.equal(past.status, 409)
  } finally {
    await t.close()
  }
})

test('availability: guests out of range → 400; out-of-window date → empty slots', async () => {
  const t = await startTestServer()
  try {
    const badGuests = await fetch(`${t.baseUrl}/api/public/availability?date=2035-01-01&guests=99`)
    assert.equal(badGuests.status, 400)

    const noGuests = await fetch(`${t.baseUrl}/api/public/availability?date=2035-01-01`)
    assert.equal(noGuests.status, 400)

    const slot = nextOpenSlot(t.db)
    const ok = await fetch(`${t.baseUrl}/api/public/availability?date=${slot.date}&guests=4`)
    assert.equal(ok.status, 200)
    const body = await ok.json()
    assert.equal(body.date, slot.date)
    assert.equal(body.guests, 4)
    assert.ok(body.slots.length > 0, 'there are bookable slots on an open day')
    assert.ok(body.slots.every((s) => /^\d{2}:\d{2}$/.test(s.time) && typeof s.available === 'boolean'))

    const far = await fetch(`${t.baseUrl}/api/public/availability?date=2035-01-01&guests=4`)
    assert.equal(far.status, 200)
    const farBody = await far.json()
    assert.deepEqual(farBody.slots, [])

    const malformed = await fetch(`${t.baseUrl}/api/public/availability?date=not-a-date&guests=4`)
    assert.equal(malformed.status, 200)
    assert.deepEqual((await malformed.json()).slots, [])
  } finally {
    await t.close()
  }
})

test('booking succeeds → 201 pending; lookup by ref + phone last 4', async () => {
  const t = await startTestServer()
  try {
    const slot = nextOpenSlot(t.db)
    const res = await fetch(
      `${t.baseUrl}/api/public/reservations`,
      jsonInit('POST', reservationBody(slot, { name: 'Arjun Kumar', guests: 4 }))
    )
    assert.equal(res.status, 201)
    const body = await res.json()
    assert.match(body.ref, /^MRD-[A-HJ-NP-Z2-9]{6}$/)
    assert.equal(body.status, 'pending')
    assert.equal(body.date, slot.date)
    assert.equal(body.time, slot.time)
    assert.equal(body.guests, 4)

    // lookup with the last 4 digits
    const lookup = await fetch(`${t.baseUrl}/api/public/reservations/${body.ref}?phone=3210`)
    assert.equal(lookup.status, 200)
    const found = await lookup.json()
    assert.equal(found.ref, body.ref)
    assert.equal(found.status, 'pending')
    assert.equal(found.guests, 4)
    // the full number also works
    const lookupFull = await fetch(`${t.baseUrl}/api/public/reservations/${body.ref}?phone=9876543210`)
    assert.equal(lookupFull.status, 200)

    // wrong last-4 → generic 404 (no details leaked)
    const wrong = await fetch(`${t.baseUrl}/api/public/reservations/${body.ref}?phone=9999`)
    assert.equal(wrong.status, 404)
    assert.equal((await wrong.json()).error.code, 'NOT_FOUND')
    const missing = await fetch(`${t.baseUrl}/api/public/reservations/MRD-XXXXXX?phone=3210`)
    assert.equal(missing.status, 404)
  } finally {
    await t.close()
  }
})

test('cancel ok when > 2h away; second cancel → 409', async () => {
  const t = await startTestServer()
  try {
    const slot = nextOpenSlot(t.db)
    const res = await fetch(
      `${t.baseUrl}/api/public/reservations`,
      jsonInit('POST', reservationBody(slot))
    )
    const { ref } = await res.json()

    const cancel = await fetch(
      `${t.baseUrl}/api/public/reservations/${ref}/cancel`,
      jsonInit('POST', { phone: '3210' })
    )
    assert.equal(cancel.status, 200)
    assert.deepEqual(await cancel.json(), { ref, status: 'cancelled' })

    const again = await fetch(
      `${t.baseUrl}/api/public/reservations/${ref}/cancel`,
      jsonInit('POST', { phone: '3210' })
    )
    assert.equal(again.status, 409)

    // wrong phone on cancel → generic 404
    const wrongPhone = await fetch(
      `${t.baseUrl}/api/public/reservations/${ref}/cancel`,
      jsonInit('POST', { phone: '1111' })
    )
    assert.equal(wrongPhone.status, 404)
  } finally {
    await t.close()
  }
})

test('cancel rejected (< 2h before the slot) → 403', async () => {
  const t = await startTestServer()
  try {
    // a reservation starting 30 minutes from now (IST) — inserted directly,
    // because the public API would rightly refuse such a late booking.
    const soon = istDateAndTime(istNowMs() + 30 * 60 * 1000)
    insertReservationRow(t.db, {
      ref: 'MRD-SOON1',
      name: 'Last Minute',
      phone: '9876543211',
      guests: 2,
      date: soon.date,
      time: soon.time,
      status: 'pending',
    })
    const res = await fetch(
      `${t.baseUrl}/api/public/reservations/MRD-SOON1/cancel`,
      jsonInit('POST', { phone: '3211' })
    )
    assert.equal(res.status, 403)
    const body = await res.json()
    assert.equal(body.error.code, 'FORBIDDEN')
    assert.match(body.error.message, /2 hours/i)
  } finally {
    await t.close()
  }
})

test('after a cancel the table is freed — the same slot can be booked again', async () => {
  const t = await startTestServer()
  try {
    const slot = nextOpenSlot(t.db)
    const first = await fetch(
      `${t.baseUrl}/api/public/reservations`,
      jsonInit('POST', reservationBody(slot, { guests: 8 }))
    )
    assert.equal(first.status, 201)
    const { ref } = await first.json()

    const cancel = await fetch(
      `${t.baseUrl}/api/public/reservations/${ref}/cancel`,
      jsonInit('POST', { phone: '3210' })
    )
    assert.equal(cancel.status, 200)

    const second = await fetch(
      `${t.baseUrl}/api/public/reservations`,
      jsonInit('POST', reservationBody(slot, { guests: 8, phone: '9876543211' }))
    )
    assert.equal(second.status, 201, 'the freed table must be re-allocatable')
    const secondBody = await second.json()
    // the second booking gets the SAME table — proof it was released by the cancel
    const row = t.db.prepare('SELECT table_ids FROM reservations WHERE ref = ?').get(secondBody.ref)
    assert.deepEqual(JSON.parse(row.table_ids), [10])
  } finally {
    await t.close()
  }
})

test('bookings closed → 503', async () => {
  const t = await startTestServer()
  try {
    t.db
      .prepare("UPDATE settings SET value = 'false' WHERE key = 'bookingsOpen'")
      .run()
    const slot = nextOpenSlot(t.db)
    const res = await fetch(
      `${t.baseUrl}/api/public/reservations`,
      jsonInit('POST', reservationBody(slot))
    )
    assert.equal(res.status, 503)
    assert.equal((await res.json()).error.code, 'BOOKINGS_CLOSED')
  } finally {
    await t.close()
  }
})
