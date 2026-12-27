import { test } from 'node:test'
import assert from 'node:assert/strict'
import { startTestServer, loginAdmin, jsonInit, nextOpenSlot, reservationBody } from './helpers.js'

test('authenticated dashboard can create, edit and delete tables and menu items, and save settings', async () => {
  const t = await startTestServer()
  try {
    const { cookie } = await loginAdmin(t.baseUrl)
    const request = async (method, path, body, status = 200) => {
      const res = await fetch(t.baseUrl + '/api/admin' + path,
        body === undefined ? { method, headers: { cookie } } : jsonInit(method, body, { cookie }))
      const data = await res.json()
      assert.equal(res.status, status, JSON.stringify(data))
      return data
    }
    const table = await request('POST', '/tables', { label: 'Test Table', capacity: 3 }, 201)
    const editedTable = await request('PATCH', '/tables/' + table.id, { capacity: 5, active: false })
    assert.equal(editedTable.capacity, 5)
    assert.equal(editedTable.active, false)
    await request('DELETE', '/tables/' + table.id)
    assert.ok(!(await request('GET', '/tables')).some(row => row.id === table.id))
    const item = await request('POST', '/menu', { category: 'test', name_en: 'Test Item', price: 90 }, 201)
    const editedItem = await request('PATCH', '/menu/' + item.id, { price: 120, available: false })
    assert.equal(editedItem.price, 120)
    assert.equal(editedItem.available, false)
    await request('DELETE', '/menu/' + item.id)
    assert.ok(!(await request('GET', '/menu')).some(row => row.id === item.id))
    const settings = await request('PUT', '/settings', { settings: { bookingsOpen: false, showPrices: true } })
    assert.equal(settings.bookingsOpen, false)
    assert.equal((await request('GET', '/settings')).showPrices, true)
  } finally {
    await t.close()
  }
})

test('authenticated staff can edit a reservation and reallocate its table', async () => {
  const t = await startTestServer()
  try {
    const { cookie } = await loginAdmin(t.baseUrl)
    const slot = nextOpenSlot(t.db)
    const create = await fetch(t.baseUrl + '/api/public/reservations', jsonInit('POST', reservationBody(slot, { guests: 2 })))
    assert.equal(create.status, 201)
    const { ref } = await create.json()
    const id = t.db.prepare('SELECT id FROM reservations WHERE ref = ?').get(ref).id
    const edit = await fetch(t.baseUrl + '/api/admin/reservations/' + id,
      jsonInit('PATCH', { guests: 4, status: 'confirmed' }, { cookie }))
    const body = await edit.json()
    assert.equal(edit.status, 200, JSON.stringify(body))
    assert.equal(body.guests, 4)
    assert.equal(body.status, 'confirmed')
    const row = t.db.prepare('SELECT table_ids FROM reservations WHERE id = ?').get(id)
    assert.deepEqual(JSON.parse(row.table_ids), [4])
  } finally {
    await t.close()
  }
})

test('new bilingual featured dishes appear publicly, and sample verification and photo validation work', async () => {
  const t = await startTestServer()
  try {
    const { cookie } = await loginAdmin(t.baseUrl)
    const create = await fetch(t.baseUrl + '/api/admin/menu', jsonInit('POST', {
      category: 'chef-specials', name_en: 'Test festive dosa', name_ta: 'சிறப்பு தோசை',
      description_en: 'Bilingual test dish', price: 175, era: 'contemporary',
      featured: true, available: true, image: '/images/dosa-800.webp', sample: true,
    }, { cookie }))
    assert.equal(create.status, 201)
    const dish = await create.json()
    const list = () => fetch(t.baseUrl + '/api/public/menu').then(res => res.json())
    let publicDish = (await list()).find(item => item.id === dish.id)
    assert.equal(publicDish.category, 'chef-specials')
    assert.equal(publicDish.name.ta, 'சிறப்பு தோசை')
    assert.equal(publicDish.image, '/images/dosa-800.webp')
    assert.equal(publicDish.featured, true)
    assert.equal(publicDish.price, null)
    const confirm = await fetch(t.baseUrl + '/api/admin/menu/' + dish.id, jsonInit('PATCH', { sample: false }, { cookie }))
    assert.equal(confirm.status, 200)
    assert.equal((await confirm.json()).sample, false)
    const bad = await fetch(t.baseUrl + '/api/admin/menu/' + dish.id, jsonInit('PATCH', { image: 'javascript:alert(1)' }, { cookie }))
    assert.equal(bad.status, 400)
    const showPrices = await fetch(t.baseUrl + '/api/admin/settings', jsonInit('PUT', { settings: { showPrices: true } }, { cookie }))
    assert.equal(showPrices.status, 200)
    publicDish = (await list()).find(item => item.id === dish.id)
    assert.equal(publicDish.price, 175)
    assert.equal(publicDish.sample, false)
    assert.equal(publicDish.available, true)
  } finally { await t.close() }
})
