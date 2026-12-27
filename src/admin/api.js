/**
 * api.js — the ONE shared fetch helper for the admin dashboard.
 *
 * Same-origin cookies (credentials: 'same-origin'), JSON bodies, and a
 * uniform ApiError. Any 401 from the API emits a window event so the app
 * shell can drop back to the login screen with a toast.
 */

const UNAUTHORIZED_EVENT = 'mrd:admin-401'

/** Error shape mirrors the server envelope: {error:{code,message,details}}. */
export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message || `Request failed (${status})`)
    this.name = 'ApiError'
    this.status = status
    this.code = code || 'ERROR'
    this.details = details
  }
}

/** Subscribe to session-expiry events. Returns an unsubscribe function. */
export function onUnauthorized(handler) {
  window.addEventListener(UNAUTHORIZED_EVENT, handler)
  return () => window.removeEventListener(UNAUTHORIZED_EVENT, handler)
}

function emitUnauthorized() {
  window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT))
}

/** Build a query string from {key: value}, skipping empties. */
export function queryString(params) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value === undefined || value === null || value === '') continue
    search.set(key, String(value))
  }
  const str = search.toString()
  return str ? `?${str}` : ''
}

async function parseErrorBody(res) {
  try {
    const body = await res.json()
    if (body && typeof body === 'object' && body.error) {
      return {
        code: body.error.code,
        message: body.error.message,
        details: body.error.details,
      }
    }
  } catch {
    // non-JSON error body — fall through to defaults
  }
  return null
}

async function request(path, { method = 'GET', body } = {}) {
  let res
  try {
    res = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'NETWORK', 'Network error — check the connection and retry.')
  }
  if (res.status === 401) {
    emitUnauthorized()
    const parsed = await parseErrorBody(res)
    throw new ApiError(401, parsed?.code ?? 'UNAUTHORIZED', parsed?.message ?? 'Session expired — sign in again.', parsed?.details)
  }
  if (!res.ok) {
    const parsed = await parseErrorBody(res)
    throw new ApiError(
      res.status,
      parsed?.code ?? 'ERROR',
      parsed?.message ?? `Request failed (${res.status}).`,
      parsed?.details
    )
  }
  return res.json()
}

export const apiGet = (path) => request(path)
export const apiPost = (path, body) => request(path, { method: 'POST', body })
export const apiPatch = (path, body) => request(path, { method: 'PATCH', body })
export const apiPut = (path, body) => request(path, { method: 'PUT', body })
export const apiDelete = (path) => request(path, { method: 'DELETE' })

/**
 * Download an authenticated file (CSV export) as a blob so expired sessions
 * surface as a toast instead of a JSON page. `filename` is what the user sees.
 */
export async function downloadFile(path, filename) {
  let res
  try {
    res = await fetch(path, { credentials: 'same-origin' })
  } catch {
    throw new ApiError(0, 'NETWORK', 'Network error — check the connection and retry.')
  }
  if (res.status === 401) {
    emitUnauthorized()
    throw new ApiError(401, 'UNAUTHORIZED', 'Session expired — sign in again.')
  }
  if (!res.ok) {
    const parsed = await parseErrorBody(res)
    throw new ApiError(res.status, parsed?.code ?? 'ERROR', parsed?.message ?? `Download failed (${res.status}).`)
  }
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** Turn ApiError.details (zod issues) into "path: message" lines. */
export function issueLines(error) {
  const issues = error?.details?.issues
  if (!Array.isArray(issues)) return []
  return issues.map((issue) => (issue.path ? `${issue.path}: ${issue.message}` : issue.message))
}
