/**
 * Minimal focus trap + restore for dialogs, drawers and sheets.
 * Usage:
 *   const trap = useFocusTrap(open, ref)
 */
import { useEffect } from 'react'

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export function trapFocus(container, event) {
  if (event.key !== 'Tab') return
  const nodes = container.querySelectorAll(FOCUSABLE)
  if (!nodes.length) {
    event.preventDefault()
    return
  }
  const first = nodes[0]
  const last = nodes[nodes.length - 1]
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

/** Returns nothing — attach onKeyDown={e => trapFocus(ref.current, e)} yourself. */
export function useFocusRestore(open, ref) {
  useEffect(() => {
    if (!open) return
    const previous = document.activeElement
    const node = ref.current
    if (node) {
      const first = node.querySelector(FOCUSABLE)
      ;(first ?? node).focus()
    }
    return () => {
      if (previous && typeof previous.focus === 'function') previous.focus()
    }
  }, [open, ref])
}
