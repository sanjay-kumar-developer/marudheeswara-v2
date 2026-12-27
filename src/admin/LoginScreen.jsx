/**
 * LoginScreen.jsx — password-only sign-in. Errors surface inline and as a
 * toast; the password can be revealed with the eye toggle.
 */
import { useState } from 'react'
import { Eye, EyeOff, LogIn } from 'lucide-react'
import { apiPost } from './api.js'
import { useToast } from './useToast.js'
import { BrandMark, Spinner } from './ui.jsx'

export function LoginScreen({ onSuccess }) {
  const toast = useToast()
  const [password, setPassword] = useState('')
  const [reveal, setReveal] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    if (busy || password === '') return
    setBusy(true)
    setError('')
    try {
      await apiPost('/api/admin/login', { password })
      toast.success('Signed in', 'Welcome back to the staff desk.')
      onSuccess()
    } catch (err) {
      const message = err?.message || 'Could not sign in — try again.'
      setError(message)
      toast.error('Sign-in failed', message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="admin-login flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="admin-login-card card w-full max-w-sm p-6 sm:p-8">
        <div className="flex flex-col items-center gap-3 text-center">
          <BrandMark size={46} />
          <div>
            <h1 className="font-display text-2xl font-semibold text-maroon">Marudheeswara</h1>
            <p className="mt-1 text-xs font-semibold tracking-[0.2em] text-mute uppercase">Staff dashboard</p>
          </div>
        </div>

        <form className="mt-7 flex flex-col gap-4" onSubmit={submit}>
          <div>
            <label className="label" htmlFor="admin-password">
              Admin password
            </label>
            <div className="relative">
              <input
                id="admin-password"
                className="input pr-12"
                type={reveal ? 'text' : 'password'}
                name="password"
                autoComplete="current-password"
                placeholder="Enter the staff password"
                value={password}
                autoFocus
                aria-invalid={error ? 'true' : 'false'}
                aria-describedby={error ? 'admin-password-error' : undefined}
                onChange={(event) => setPassword(event.target.value)}
                disabled={busy}
              />
              <button
                type="button"
                className="btn btn-ghost btn-sm absolute top-1 right-1"
                aria-label={reveal ? 'Hide password' : 'Show password'}
                onClick={() => setReveal((value) => !value)}
              >
                {reveal ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
              </button>
            </div>
            {error ? (
              <p id="admin-password-error" role="alert" className="mt-2 text-xs font-semibold text-kumkum">
                {error}
              </p>
            ) : null}
          </div>

          <button type="submit" className="btn btn-primary w-full" disabled={busy || password === ''}>
            {busy ? <Spinner /> : <LogIn size={15} aria-hidden="true" />}
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 text-center text-[11px] leading-relaxed text-mute">
          Staff access only. This area is excluded from search engines.
        </p>
      </div>
    </main>
  )
}
