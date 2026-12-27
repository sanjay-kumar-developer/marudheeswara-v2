import { useCallback, useEffect, useMemo, useState } from 'react'
import { OrderContext, readStored } from './context'
import { useSiteData } from '../../hooks/useSiteData'

/**
 * Tiny order-builder state: { menuId: qty }.
 * Names/prices are looked up from menu data at render time so a language
 * switch is reflected immediately. Persisted to sessionStorage (try/catch).
 */
export function OrderProvider({ children }) {
  const [storedItems, setItems] = useState(readStored)
  const { allItems, loading } = useSiteData()

  // The live menu may replace sample IDs or remove sold-out dishes.
  // Derive the visible cart from currently available dishes.
  const items = useMemo(() => {
    if (loading) return storedItems
    const available = new Set(allItems.filter(d => d.available !== false).map(d => String(d.id)))
    return Object.fromEntries(Object.entries(storedItems).filter(([id]) => available.has(id)))
  }, [allItems, loading, storedItems])

  useEffect(() => {
    try {
      sessionStorage.setItem('mrw-order', JSON.stringify(items))
    } catch {
      /* ignore */
    }
  }, [items])

  const add = useCallback((menuId) => {
    setItems((prev) => ({ ...prev, [menuId]: Math.min((prev[menuId] ?? 0) + 1, 20) }))
  }, [])

  const setQty = useCallback((menuId, qty) => {
    setItems((prev) => {
      const next = { ...prev }
      if (qty <= 0) delete next[menuId]
      else next[menuId] = Math.min(qty, 20)
      return next
    })
  }, [])

  const remove = useCallback((menuId) => {
    setItems((prev) => {
      const next = { ...prev }
      delete next[menuId]
      return next
    })
  }, [])

  const clear = useCallback(() => setItems({}), [])

  const count = useMemo(() => Object.values(items).reduce((a, b) => a + b, 0), [items])

  const value = useMemo(
    () => ({ items, count, add, setQty, remove, clear }),
    [items, count, add, setQty, remove, clear],
  )

  return <OrderContext.Provider value={value}>{children}</OrderContext.Provider>
}
