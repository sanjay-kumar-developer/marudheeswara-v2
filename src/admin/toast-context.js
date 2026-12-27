/**
 * toast-context.js — the context object shared by ToastProvider and useToast.
 * Kept in its own module so component files stay component-only.
 */
import { createContext } from 'react'

/** Value shape: { show(toast) → id, dismiss(id) }. */
export const ToastContext = createContext(null)
