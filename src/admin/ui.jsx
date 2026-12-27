/**
 * ui.jsx — shared admin UI primitives (components only; metadata lives in
 * display.js, data hooks in hooks.js). Everything favours native controls
 * with visible focus, 44px tap targets on phones, and calm brand surfaces.
 */
import { useId, useRef } from 'react'
import { CircleAlert, Inbox, Loader2, RefreshCw, X } from 'lucide-react'
import { trapFocus, useFocusRestore } from '../lib/focusTrap.js'
import { STATUS_META } from './display.js'

/* ---- feedback ----------------------------------------------------------- */

export function Spinner({ size = 16, className = '' }) {
  return <Loader2 size={size} className={`animate-spin ${className}`} aria-hidden="true" />
}

export function Skeleton({ className = '' }) {
  return <div className={`skel ${className}`} aria-hidden="true" />
}

export function SkeletonRows({ rows = 6, className = '' }) {
  return (
    <div className={`flex flex-col gap-2 ${className}`} aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-12 w-full" />
      ))}
    </div>
  )
}

export function LoadingBlock({ label = 'Loading…', rows = 5 }) {
  return (
    <div className="p-4">
      <p className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-wide text-mute uppercase">
        <Spinner /> {label}
      </p>
      <SkeletonRows rows={rows} />
    </div>
  )
}

export function ErrorState({ error, onRetry, title = 'Something went wrong' }) {
  const message = error?.message || 'Unexpected error.'
  return (
    <div className="card m-4 flex flex-col items-start gap-3 border-kumkum/30 bg-kumkum/5 p-5">
      <div className="flex items-center gap-2 text-kumkum">
        <CircleAlert size={18} aria-hidden="true" />
        <p className="text-sm font-semibold">{title}</p>
      </div>
      <p className="text-sm text-mute">{message}</p>
      {onRetry ? (
        <button type="button" className="btn btn-outline" onClick={onRetry}>
          <RefreshCw size={15} aria-hidden="true" /> Retry
        </button>
      ) : null}
    </div>
  )
}

export function EmptyState({ icon: Icon = Inbox, title, hint }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-sand/25 text-mute">
        <Icon size={20} aria-hidden="true" />
      </span>
      <p className="text-sm font-semibold text-ink">{title}</p>
      {hint ? <p className="max-w-xs text-xs text-mute">{hint}</p> : null}
    </div>
  )
}

/* ---- brand ---------------------------------------------------------------- */

/** Kolam-inspired mark (brass ring + maroon bindu) used in the top bar and login. */
export function BrandMark({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="shrink-0">
      <circle cx="20" cy="20" r="17.5" fill="none" stroke="#b8863b" strokeWidth="1.4" />
      <circle cx="20" cy="20" r="12.5" fill="none" stroke="#b8863b" strokeWidth="0.8" strokeDasharray="2 3" />
      <circle cx="20" cy="20" r="4.6" fill="#4b1016" />
      <circle cx="20" cy="7.5" r="1.8" fill="#4b1016" />
      <circle cx="32.5" cy="20" r="1.8" fill="#4b1016" />
      <circle cx="20" cy="32.5" r="1.8" fill="#4b1016" />
      <circle cx="7.5" cy="20" r="1.8" fill="#4b1016" />
    </svg>
  )
}

/* ---- statuses ----------------------------------------------------------- */

export function StatusBadge({ status }) {
  const meta = STATUS_META[status] ?? { label: status, badge: 'badge' }
  return <span className={meta.badge}>{meta.label}</span>
}

/* ---- form atoms ---------------------------------------------------------- */

export function Switch({ id, checked, onChange, label, disabled = false }) {
  return (
    <button
      type="button"
      id={id}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className="switch"
      disabled={disabled}
      onClick={() => onChange(!checked)}
    />
  )
}

/* ---- overlays ------------------------------------------------------------- */

/**
 * Drawer: right sheet on ≥md, bottom sheet on phones. Escape closes, focus is
 * trapped while open and restored on close.
 */
export function Drawer({ open, onClose, title, children, footer, wide = false }) {
  const panelRef = useRef(null)
  const titleId = useId()
  useFocusRestore(open, panelRef)

  if (!open) return null
  return (
    <div
      className="scrim"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose()
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`drawer ${wide ? 'md:w-[34rem]' : ''}`}
        onKeyDown={(event) => trapFocus(panelRef.current, event)}
      >
        <header className="flex items-center justify-between gap-3 border-b border-sand/60 px-4 py-3">
          <h2 id={titleId} className="font-display text-lg font-semibold text-maroon">
            {title}
          </h2>
          <button type="button" className="btn btn-ghost btn-sm" aria-label="Close" onClick={onClose}>
            <X size={16} aria-hidden="true" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-4 py-4">{children}</div>
        {footer ? <footer className="border-t border-sand/60 bg-jasmine/60 px-4 py-3">{footer}</footer> : null}
      </div>
    </div>
  )
}

/** Small centred dialog (confirmations). */
export function Modal({ open, onClose, title, children, footer }) {
  const panelRef = useRef(null)
  const titleId = useId()
  useFocusRestore(open, panelRef)

  if (!open) return null
  return (
    <div
      className="scrim"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose()
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="modal"
        onKeyDown={(event) => trapFocus(panelRef.current, event)}
      >
        <h2 id={titleId} className="font-display text-lg font-semibold text-maroon">
          {title}
        </h2>
        <div className="mt-3 text-sm text-ink">{children}</div>
        {footer ? <div className="mt-5 flex flex-wrap justify-end gap-2">{footer}</div> : null}
      </div>
    </div>
  )
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  tone = 'primary',
  busy = false,
  onConfirm,
  onCancel,
}) {
  return (
    <Modal
      open={open}
      onClose={busy ? () => {} : onCancel}
      title={title}
      footer={
        <>
          <button type="button" className="btn btn-outline" onClick={onCancel} disabled={busy}>
            Go back
          </button>
          <button
            type="button"
            className={`btn ${tone === 'danger' ? 'btn-danger' : 'btn-primary'}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? <Spinner /> : null}
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-mute">{message}</p>
    </Modal>
  )
}
