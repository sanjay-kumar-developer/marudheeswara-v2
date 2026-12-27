import { useCallback, useSyncExternalStore } from 'react'

/**
 * Media-query hooks built on useSyncExternalStore — the canonical pattern.
 * No setState inside effects (v6 A5 lint pass); the snapshot is read during
 * render, so there are no cascading renders and no tearing.
 */

/** Subscribe to any media query. */
function useMatchMedia(query) {
  const subscribe = useCallback(
    (onChange) => {
      const mq = window.matchMedia(query)
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    },
    [query],
  )
  const getSnapshot = useCallback(() => window.matchMedia(query).matches, [query])
  return useSyncExternalStore(subscribe, getSnapshot, () => false)
}

/** Reactive prefers-reduced-motion (updates if the OS setting changes). */
export function usePrefersReducedMotion() {
  return useMatchMedia('(prefers-reduced-motion: reduce)')
}

/** True on coarse-pointer devices (phones/tablets). */
export function useIsTouch() {
  return useMatchMedia('(pointer: coarse)')
}

/** Simple media query hook. */
export function useMediaQuery(query) {
  return useMatchMedia(query)
}
