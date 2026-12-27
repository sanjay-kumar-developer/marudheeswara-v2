import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '../lib/scroll'
import { registerMarqueeRow } from '../lib/motion'

/**
 * Ticker — a thin infinite ribbon driven by the shared marquee engine
 * (lib/motion.js). Two sizes:
 *   · size="sm" — tiny uppercase strip (hero bottom edge)
 *   · size="lg" — giant outlined-English / solid-Tamil ribbon (footer)
 *
 * `items` is either an array of strings (current UI language) or an array of
 * {en, ta} pairs — pairs render "EN ✦ தமிழ்" so both scripts always show.
 * Fully static under reduced motion.
 */

function Sep() {
  return (
    <svg width="9" height="9" viewBox="0 0 10 10" className="ticker-sep shrink-0" aria-hidden="true">
      <path d="M5 0.4 L9.6 5 L5 9.6 L0.4 5 Z" fill="currentColor" />
    </svg>
  )
}

function Items({ items, bilingual }) {
  return (
    <>
      {items.map((it, i) => (
        <span key={i} className="flex shrink-0 items-center">
          {bilingual && typeof it === 'object' ? (
            <>
              <span className="ticker-item-en">{it.en}</span>
              <Sep />
              <span className="ticker-item-ta" lang="ta">
                {it.ta}
              </span>
            </>
          ) : (
            <span className="ticker-item">{typeof it === 'object' ? it.en : it}</span>
          )}
          <Sep />
        </span>
      ))}
    </>
  )
}

export default function Ticker({ items, size = 'sm', className = '', speed = 46 }) {
  const wrapRef = useRef(null)
  const trackRef = useRef(null)
  const bilingual = items.length > 0 && typeof items[0] === 'object'

  useEffect(() => {
    if (prefersReducedMotion()) return undefined
    const wrap = wrapRef.current
    const track = trackRef.current
    if (!wrap || !track) return undefined

    const handle = registerMarqueeRow({ el: track, baseDir: 1, baseSpeed: speed, startOffset: 0 })

    const io = new IntersectionObserver(
      (entries) => {
        handle.active = entries.some((e) => e.isIntersecting)
      },
      { rootMargin: '12% 0px' },
    )
    io.observe(wrap)
    return () => {
      io.disconnect()
      handle.destroy()
    }
  }, [speed])

  return (
    <div
      ref={wrapRef}
      className={`ticker-row relative ${size === 'lg' ? 'ticker-lg' : ''} ${className}`}
      aria-hidden="true"
    >
      <div ref={trackRef} className="ticker-track">
        <div className="flex shrink-0 items-center">
          <Items items={items} bilingual={bilingual} />
        </div>
        <div className="flex shrink-0 items-center">
          <Items items={items} bilingual={bilingual} />
        </div>
      </div>
    </div>
  )
}
