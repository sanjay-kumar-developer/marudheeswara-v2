/**
 * hooks.js — the admin dashboard's shared hooks (no components here).
 *
 *  useAsyncData(fetcher, deps)  fetch + loading/error/ready state; `deps` is
 *                               an array (JSON-keyed) so refreshes keep old
 *                               data on screen instead of flashing skeletons.
 *  useAutoRefresh(intervalMs)   bumps a key on window focus AND on a timer —
 *                               feed the key into useAsyncData's deps.
 *  useToday()                   IST "today", re-checked on focus/minute-tick.
 *  useDebounced(value, ms)      debounced mirror of a value (search boxes).
 *
 * Nothing here sets state synchronously inside effect bodies — updates only
 * happen from async callbacks, timers and listeners.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { BOOT_TODAY, istTodayStr } from './time.js'

export function useAsyncData(fetcher, deps = []) {
  const [state, setState] = useState({ data: undefined, error: undefined, stamp: 0, key: null })
  const [reloadCount, setReloadCount] = useState(0)
  const fetcherRef = useRef(fetcher)

  // Keep the latest fetcher for the next run without retriggering the effect.
  useEffect(() => {
    fetcherRef.current = fetcher
  })

  const depKey = JSON.stringify(deps)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const data = await fetcherRef.current()
        if (!cancelled) {
          setState({
            data,
            error: undefined,
            stamp: Date.now(),
            key: depKey,
          })
        }
      } catch (error) {
        if (!cancelled) {
          setState({ data: undefined, error, stamp: Date.now(), key: depKey })
        }
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [depKey, reloadCount])

  const reload = useCallback(() => setReloadCount((n) => n + 1), [])

  // Derived: "fresh" only when the stored data belongs to the current deps.
  const loading = state.key !== depKey
  return {
    loading,
    data: state.data,
    error: state.error,
    stamp: state.stamp,
    reload,
    /** Replace the cached data locally (optimistic updates). */
    setData(updater) {
      setState((prev) => ({ ...prev, data: typeof updater === 'function' ? updater(prev.data) : updater }))
    },
  }
}

/** Refresh key that bumps on window focus AND every `intervalMs`. */
export function useAutoRefresh(intervalMs = 30_000) {
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const bump = () => setTick((n) => n + 1)
    const id = window.setInterval(bump, intervalMs)
    window.addEventListener('focus', bump)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('focus', bump)
    }
  }, [intervalMs])
  const refresh = useCallback(() => setTick((n) => n + 1), [])
  return [tick, refresh]
}

/** IST today, seeded from the boot value and re-checked on focus + minute. */
export function useToday() {
  const [today, setToday] = useState(BOOT_TODAY)
  useEffect(() => {
    const check = () => {
      const next = istTodayStr()
      setToday((prev) => (prev === next ? prev : next))
    }
    const id = window.setInterval(check, 60_000)
    window.addEventListener('focus', check)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('focus', check)
    }
  }, [])
  return today
}

/** Debounced mirror of a value (for search inputs). */
export function useDebounced(value, delayMs = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), delayMs)
    return () => window.clearTimeout(id)
  }, [value, delayMs])
  return debounced
}
