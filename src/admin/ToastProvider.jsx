/**
 * ToastProvider.jsx — tiny toast store + the polite live region stack.
 * Auto-dismisses (timers live on each toast row, so unmounting is clean).
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, CircleAlert, X } from 'lucide-react'
import { ToastContext } from './toast-context.js'

const ICONS = {
  success: Check,
  error: CircleAlert,
}

const ACCENT = {
  success: 'bg-leaf',
  error: 'bg-kumkum',
}

function ToastRow({ toast, onDismiss }) {
  useEffect(() => {
    if (!toast.duration) return undefined
    const id = window.setTimeout(() => onDismiss(toast.id), toast.duration)
    return () => window.clearTimeout(id)
  }, [toast.id, toast.duration, onDismiss])

  const Icon = ICONS[toast.tone] ?? CircleAlert
  return (
    <div className={`toast toast-${toast.tone}`} role="status">
      <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-jasmine ${ACCENT[toast.tone] ?? 'bg-mute'}`}>
        <Icon size={14} strokeWidth={2.5} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink">{toast.title}</p>
        {toast.message ? <p className="mt-0.5 text-xs leading-snug text-mute">{toast.message}</p> : null}
      </div>
      <button
        type="button"
        className="btn btn-ghost btn-sm -mr-1.5 -mt-1 self-start"
        aria-label={`Dismiss: ${toast.title}`}
        onClick={() => onDismiss(toast.id)}
      >
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  )
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const nextId = useRef(1)

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id))
  }, [])

  const show = useCallback(
    ({ tone = 'success', title = '', message = '', duration = 4500 }) => {
      const id = nextId.current++
      setToasts((prev) => [...prev.slice(-3), { id, tone, title, message, duration }])
      return id
    },
    []
  )

  return (
    <ToastContext.Provider value={{ show, dismiss }}>
      {children}
      <div className="toast-stack" aria-live="polite" aria-atomic="false">
        {toasts.map((toast) => (
          <ToastRow key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}
