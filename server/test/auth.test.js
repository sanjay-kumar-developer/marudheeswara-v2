/**
 * auth.test.js — every admin route requires a valid cookie; wrong password is
 * a generic 401; the login throttle (5 attempts / 15 min / IP) returns 429 on
 * the 6th attempt when rate limiting is on.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  jsonInit,
  loginAdmin,
  startTestServer,
} from './helpers.js'

// Every admin route except /login must answer 401 without a valid cookie.
const PROTECTED_ROUTES = [
  ['POST', '/api/admin/logout'],
  ['GET', '/api/admin/me'],
  ['GET', '/api/admin/summary'],
  ['GET', '/api/admin/reservations'],
  ['GET', '/api/admin/reservations/1'],
  ['POST', '/api/admin/reservations'],
  ['PATCH', '/api/admin/reservations/1'],
  ['GET', '/api/admin/export.csv'],
  ['GET', '/api/admin/tables'],
  ['POST', '/api/admin/tables'],
  ['PATCH', '/api/admin/tables/1'],
  ['DELETE', '/api/admin/tables/1'],
  ['GET', '/api/admin/menu'],
  ['POST', '/api/admin/menu'],
  ['PATCH', '/api/admin/menu/1'],
  ['DELETE', '/api/admin/menu/1'],
  ['GET', '/api/admin/settings'],
  ['PUT', '/api/admin/settings'],
]

test('every admin route returns 401 without a valid cookie', async () => {
  const t = await startTestServer()
  try {
    for (const [method, path] of PROTECTED_ROUTES) {
      const init = ['GET', 'DELETE'].includes(method)
        ? { method }
        : jsonInit(method, {})
      const res = await fetch(`${t.baseUrl}${path}`, init)
      assert.equal(res.status, 401, `${method} ${path} should be 401`)
      const body = await res.json()
      assert.equal(body.error.code, 'UNAUTHORIZED', `${method} ${path} error code`)
      assert.ok(body.error.message.length > 0)
    }
  } finally {
    await t.close()
  }
})

test('a tampered cookie is rejected with 401', async () => {
  const t = await startTestServer()
  try {
    const res = await fetch(`${t.baseUrl}/api/admin/me`, {
      headers: { cookie: 'mrw_admin=not.a.jwt' },
    })
    assert.equal(res.status, 401)
  } finally {
    await t.close()
  }
})

test('login with the wrong password → generic 401, no cookie', async () => {
  const t = await startTestServer()
  try {
    const res = await fetch(`${t.baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: 'wrong-password' }),
    })
    assert.equal(res.status, 401)
    const body = await res.json()
    assert.equal(body.error.code, 'UNAUTHORIZED')
    assert.equal(body.error.message, 'Invalid credentials')
    const setCookies =
      typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : []
    assert.equal(setCookies.length, 0, 'no cookie must be set on failure')
  } finally {
    await t.close()
  }
})

test('login happy path: cookie set, me ok, logout clears', async () => {
  const t = await startTestServer()
  try {
    const { res, cookie } = await loginAdmin(t.baseUrl)
    assert.equal(res.status, 200)
    assert.ok(cookie.startsWith('mrw_admin='), 'auth cookie is set')

    const me = await fetch(`${t.baseUrl}/api/admin/me`, { headers: { cookie } })
    assert.equal(me.status, 200)
    assert.deepEqual(await me.json(), { ok: true })

    const out = await fetch(`${t.baseUrl}/api/admin/logout`, {
      method: 'POST',
      headers: { cookie },
    })
    assert.equal(out.status, 200)
  } finally {
    await t.close()
  }
})

test('login rate limit: the 6th attempt within 15 minutes → 429', async () => {
  const t = await startTestServer({ rateLimit: true })
  try {
    for (let attempt = 1; attempt <= 5; attempt++) {
      const res = await fetch(`${t.baseUrl}/api/admin/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ password: 'wrong-password' }),
      })
      assert.equal(res.status, 401, `attempt ${attempt} should still be 401`)
    }
    const sixth = await fetch(`${t.baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: 'wrong-password' }),
    })
    assert.equal(sixth.status, 429)
    const body = await sixth.json()
    assert.equal(body.error.code, 'RATE_LIMITED')
  } finally {
    await t.close()
  }
})
