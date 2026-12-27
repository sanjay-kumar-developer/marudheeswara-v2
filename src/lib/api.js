/**
 * api.js — thin fetch wrapper for the site's public API.
 *
 * Silent by design: when the API is unreachable (static hosting, server
 * down, offline) every call resolves to null instead of throwing, so the
 * site falls back to its v5 WhatsApp-only mode without console noise.
 * Only POSTReservation surfaces structured errors (bad slot / full /
 * closed) because the guest needs to see them.
 */

const TIMEOUT_MS = 4500

async function request(path, options = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(path, {
      ...options,
      credentials: 'same-origin',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) },
    })
    const data = await res.json().catch(() => null)
    return { ok: res.ok, status: res.status, data }
  } catch {
    /* network error / timeout / aborted — treat as unreachable */
    return null
  } finally {
    clearTimeout(timer)
  }
}

/** GET → parsed JSON or null (unreachable). */
export async function apiGet(path) {
  const result = await request(path)
  if (result === null || !result.ok) return null
  return result.data
}

/** GET → the full envelope { ok, status, data } or null (unreachable) —
 *  lets callers distinguish 404 (“not found”) from an unreachable API. */
export async function apiGetResult(path) {
  return request(path)
}

/**
 * POST → { ok, status, data } or null (unreachable).
 * ok:false carries the server's { error: { code, message } } for display.
 */
export async function apiPost(path, body) {
  return request(path, { method: 'POST', body: JSON.stringify(body ?? {}) })
}
