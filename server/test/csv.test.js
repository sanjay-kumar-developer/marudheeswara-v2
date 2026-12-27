/**
 * csv.test.js — the export quotes every field, doubles embedded quotes and
 * prefixes a single quote on cells that start with = + - @ (formula
 * injection protection). The reservation is created via the admin API.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { jsonInit, loginAdmin, nextOpenSlot, startTestServer } from './helpers.js'

test('export.csv escapes formula-like cells', async () => {
  const t = await startTestServer()
  try {
    const { cookie } = await loginAdmin(t.baseUrl)
    const slot = nextOpenSlot(t.db)

    // malicious name + notes via the admin (manual) create route
    const create = await fetch(
      `${t.baseUrl}/api/admin/reservations`,
      jsonInit('POST', { name: '=SUM(A1:A5)', phone: '9876543210', guests: 2, date: slot.date, time: slot.time, notes: '+HYPERLINK("x")' }, { cookie })
    )
    assert.equal(create.status, 201)
    const created = await create.json()
    assert.equal(created.source, 'manual')
    assert.equal(created.status, 'pending')

    const exportRes = await fetch(`${t.baseUrl}/api/admin/export.csv`, { headers: { cookie } })
    assert.equal(exportRes.status, 200)
    assert.match(exportRes.headers.get('content-type') ?? '', /text\/csv/)
    assert.match(exportRes.headers.get('content-disposition') ?? '', /attachment/)

    const text = await exportRes.text()
    const lines = text.split(/\r?\n/).filter((l) => l.length > 0)
    assert.deepEqual(
      lines[0],
      '"ref","date","time","name","phone","guests","status","tables","source","notes","created_at"',
      'the header row is fully quoted'
    )

    // the dangerous name cell: quote-prefixed AND fully quoted
    const expectedNameCell = '"' + "'=SUM(A1:A5)" + '"'
    assert.ok(text.includes(expectedNameCell), `name cell should be ${expectedNameCell}`)

    // the dangerous notes cell: quote-prefixed, embedded quotes doubled
    const expectedNotesCell = '"' + "'+HYPERLINK(\"x\")".replaceAll('"', '""') + '"'
    assert.ok(text.includes(expectedNotesCell), `notes cell should be ${expectedNotesCell}`)

    // the row exists and every field of that line is quoted
    const rowLine = lines.find((l) => l.includes(expectedNameCell))
    assert.ok(rowLine, 'the created reservation appears in the export')
    assert.equal(rowLine.split('","').length, 11, 'the row has all 11 columns')
  } finally {
    await t.close()
  }
})

test('export without a cookie → 401; filters work', async () => {
  const t = await startTestServer()
  try {
    const unauth = await fetch(`${t.baseUrl}/api/admin/export.csv`)
    assert.equal(unauth.status, 401)

    const { cookie } = await loginAdmin(t.baseUrl)
    const slot = nextOpenSlot(t.db)
    const other = await fetch(
      `${t.baseUrl}/api/admin/reservations`,
      jsonInit('POST', { name: 'Normal Person', phone: '9876543210', guests: 2, date: slot.date, time: slot.time }, { cookie })
    )
    assert.equal(other.status, 201)

    const filtered = await fetch(`${t.baseUrl}/api/admin/export.csv?date=${slot.date}`, { headers: { cookie } })
    assert.equal(filtered.status, 200) // unknown query key is simply ignored
    const text = await filtered.text()
    assert.ok(text.includes('Normal Person'))

    const byStatus = await fetch(`${t.baseUrl}/api/admin/export.csv?status=cancelled`, { headers: { cookie } })
    assert.equal(byStatus.status, 200)
    const body = await byStatus.text()
    const dataLines = body.split(/\r?\n/).filter((l) => l.length > 0)
    assert.equal(dataLines.length, 1, 'only the header — nothing is cancelled')
  } finally {
    await t.close()
  }
})
