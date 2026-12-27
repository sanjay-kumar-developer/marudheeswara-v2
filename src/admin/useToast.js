/**
 * useToast.js — toast access hook.
 *
 *   const toast = useToast()
 *   toast.success('Saved', 'Your changes are live.')
 *   toast.error('Could not save', 'Try again in a moment.')
 *   const id = toast.show({ tone: 'success', title: '…' })
 *   toast.dismiss(id)
 */
import { useContext, useMemo } from 'react'
import { ToastContext } from './toast-context.js'

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>')
  const { show, dismiss } = ctx
  return useMemo(
    () => ({
      show,
      dismiss,
      success(title, message) {
        return show({ tone: 'success', title, message })
      },
      error(title, message) {
        return show({ tone: 'error', title, message, duration: 6500 })
      },
    }),
    [show, dismiss]
  )
}
