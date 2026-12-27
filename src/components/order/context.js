import { createContext } from 'react'

/**
 * Order-builder context + storage helpers (no components here — the provider
 * lives in ./OrderContext.jsx and the hook in ./useOrder.js, so each module
 * keeps one export kind and React fast-refresh stays clean, v6 A5).
 */
export const STORAGE_KEY = 'mrw-order'

export const OrderContext = createContext(null)

export function readStored() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object') {
      const clean = {}
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof k === 'string' && Number.isInteger(v) && v > 0 && v < 99) clean[k] = v
      }
      return clean
    }
  } catch {
    /* private mode / corrupted — start fresh */
  }
  return {}
}
