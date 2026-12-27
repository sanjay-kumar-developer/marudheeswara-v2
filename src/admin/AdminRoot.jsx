/**
 * AdminRoot.jsx — the session gate: probe /api/admin/me, render the login
 * screen or the shell, and drop to login (with a toast) whenever any API
 * call answers 401. Wrapped in <ToastProvider> by AdminApp.jsx.
 */
import { useEffect, useRef, useState } from 'react'
import { apiGet, apiPost, onUnauthorized } from './api.js'
import { useToast } from './useToast.js'
import { LoginScreen } from './LoginScreen.jsx'
import { Shell } from './Shell.jsx'
import { BrandMark, Spinner } from './ui.jsx'

export function AdminRoot() {
  const toast = useToast()
  const [auth, setAuth] = useState('checking') // 'checking' | 'out' | 'in'
  const expiredOnce = useRef(false)

  // Initial session probe (the cookie may still be valid from a previous visit).
  useEffect(() => {
    let alive = true
    apiGet('/api/admin/me')
      .then(() => {
        if (alive) setAuth('in')
      })
      .catch(() => {
        if (alive) setAuth('out')
      })
    return () => {
      alive = false
    }
  }, [])

  // Any 401 from the API (expired or missing cookie) drops back to login.
  useEffect(() => {
    if (auth !== 'in') return undefined
    const handleExpiry = () => {
      if (!expiredOnce.current) {
        expiredOnce.current = true
        toast.error('Session expired', 'Please sign in again.')
      }
      setAuth('out')
    }
    return onUnauthorized(handleExpiry)
  }, [auth, toast])

  const handleLogin = () => {
    expiredOnce.current = false
    setAuth('in')
  }

  const handleSignOut = async () => {
    try {
      await apiPost('/api/admin/logout', {})
    } catch {
      // sign out locally regardless — the next /me probe will settle it
    }
    setAuth('out')
  }

  if (auth === 'checking') {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4">
        <BrandMark size={44} />
        <p className="flex items-center gap-2 text-sm font-semibold text-mute">
          <Spinner /> Checking your session…
        </p>
      </div>
    )
  }

  if (auth === 'out') {
    return <LoginScreen onSuccess={handleLogin} />
  }

  return <Shell onSignOut={handleSignOut} />
}
