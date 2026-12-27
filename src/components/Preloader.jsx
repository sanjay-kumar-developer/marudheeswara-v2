import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { getLenis, prefersReducedMotion } from '../lib/scroll'
import { site } from '../data/site'
import { useLang } from '../i18n/hooks'

/**
 * Temple entrance, 2.25 s: the original corridor is a single locally rendered
 * WebP. Two clipped halves slide apart with CSS transforms; the only other
 * animations are opacity and a small title translation. No animated SVG DOM,
 * filters, particles, giant zooms, WebGL, or per-frame JS.
 */
const SESSION_KEY = 'mrw-intro-played'
const MAX_DURATION = 2600

function shouldPlay() {
  if (prefersReducedMotion()) return false
  const forced = new URLSearchParams(window.location.search).get('preloader')
  if (forced === '0') return false
  if (forced === '1') return true
  try { return !sessionStorage.getItem(SESSION_KEY) } catch { return true }
}
function markPlayed() {
  try { sessionStorage.setItem(SESSION_KEY, '1') } catch { /* private browsing */ }
}

export default function Preloader({ onDone, onExit }) {
  const { t } = useLang()
  const [play] = useState(shouldPlay)
  const [finished, setFinished] = useState(false)
  const rootRef = useRef(null)
  const doneRef = useRef(onDone)
  const exitRef = useRef(onExit)

  useLayoutEffect(() => { doneRef.current = onDone; exitRef.current = onExit }, [onDone, onExit])

  useLayoutEffect(() => {
    if (!play || finished) return undefined
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    getLenis()?.stop()
    const frame = requestAnimationFrame(() => getLenis()?.stop())
    return () => {
      cancelAnimationFrame(frame)
      document.body.style.overflow = previousOverflow
      getLenis()?.start()
    }
  }, [play, finished])

  useEffect(() => {
    if (!play || finished) {
      doneRef.current?.()
      exitRef.current?.()
      return undefined
    }
    let ended = false
    const el = rootRef.current
    const finish = () => {
      if (ended) return
      ended = true
      markPlayed()
      setFinished(true)
      doneRef.current?.()
    }
    // Prefer the compositor's animation end. The timer covers a suspended
    // animation, missing event, or unusually slow device.
    const onStart = (e) => { if (e.animationName === 'intro-open-left') doneRef.current?.() }
    const onEnd = (e) => { if (e.animationName === 'intro-open-left') finish() }
    const onKey = (e) => {
      if (e.key === 'Escape') finish()
      if (e.key === 'Tab') {
        e.preventDefault()
        el.querySelector('button')?.focus()
      }
    }
    const timer = setTimeout(finish, MAX_DURATION)
    el.addEventListener('animationstart', onStart)
    el.addEventListener('animationend', onEnd)
    el.addEventListener('click', finish)
    window.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(timer)
      el.removeEventListener('animationstart', onStart)
      el.removeEventListener('animationend', onEnd)
      el.removeEventListener('click', finish)
      window.removeEventListener('keydown', onKey)
    }
  }, [play, finished])

  if (!play || finished) return null
  return (
    <div ref={rootRef} className="intro-root intro-lightweight fixed inset-0 z-[100] overflow-hidden select-none" role="dialog" aria-modal="true" aria-label={site.name.en}>
      <div className="intro-panel intro-panel-left" aria-hidden="true">
        <img src="/images/intro-corridor.webp" width="1440" height="900" alt="" fetchPriority="high" draggable="false" />
      </div>
      <div className="intro-panel intro-panel-right" aria-hidden="true">
        <img src="/images/intro-corridor.webp" width="1440" height="900" alt="" fetchPriority="high" draggable="false" />
      </div>
      <div className="intro-brand-lite">
        <img src="/icons/logo-256.webp" alt="" width="96" height="96" className="intro-logo-lite" />
        <p className="intro-name-lite font-brand">{site.name.en}</p>
        <span className="intro-rule-lite" aria-hidden="true" />
        <p className="intro-tamil-lite" lang="ta">{site.name.ta}</p>
        <p className="intro-area-lite">{site.area.en}</p>
      </div>
      <div className="intro-skip-lite">
        <button type="button">{t.common.skipIntro}</button>
      </div>
    </div>
  )
}
