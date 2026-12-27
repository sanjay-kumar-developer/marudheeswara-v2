import { useEffect, useRef } from 'react'
import { menu } from '../data/site'
import { gsap, prefersReducedMotion } from '../lib/scroll'
import { registerMarqueeRow } from '../lib/motion'

/**
 * GSAP-driven infinite marquee (see lib/motion.js for the shared engine).
 *
 *  · Two huge rows per marquee (Fraunces display, clamp 64 → 160px) moving
 *    in OPPOSITE directions.
 *  · English names render outlined (-webkit-text-stroke, transparent fill);
 *    Tamil names render solid — outlined Tamil glyphs render badly, so Tamil
 *    is never outlined.
 *  · A small brass leaf separates names.
 *  · Speed reacts to Lenis scroll velocity (graceful boost, eased back to
 *    rest); slows on hover (desktop); pauses off-screen via a plain
 *    IntersectionObserver — ScrollTrigger toggles proved fragile next to
 *    the hero's pinSpacing:false pin (rows froze after fast round-trips).
 *  · Each instance starts at a different loop offset so identical-content
 *    marquees never mirror each other pixel-for-pixel.
 *  · The curved cap between sheets now lives in components/SheetCap.jsx.
 *  · `items` overrides the dish names (e.g. the soil/soul background
 *    marquee behind the Section 2 heading).
 *  · Fully static under reduced motion.
 */

/* instance counter — desyncs sibling marquees across the page */
let instanceSeq = 0
/** brass leaf separator between names */
function Sep() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" className="mx-5 shrink-0 text-brass/70 md:mx-7" aria-hidden="true">
      <path
        d="M12 2.6 C 16 7, 19.2 11, 19.2 15 C 19.2 19.2, 15.6 21.4, 12 21.4 C 8.4 21.4, 4.8 19.2, 4.8 15 C 4.8 11, 8 7, 12 2.6 Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <path d="M12 21 C 12 15, 12 9, 12 3.4" stroke="currentColor" strokeWidth="1" fill="none" />
    </svg>
  )
}

/** one half of the loop; the track renders it twice (swap flips the script order) */
function Half({ items, repeats, ariaHidden = false, swap = false }) {
  return (
    <div className="flex shrink-0 items-center" aria-hidden={ariaHidden || undefined}>
      {Array.from({ length: repeats }).map((_, r) =>
        items.map((it, i) => (
          <span key={`${r}-${i}`} className="flex items-center">
            {swap ? (
              <>
                <span className="mq-ta" lang="ta">
                  {it.ta}
                </span>
                <Sep />
                <span className="mq-en">{it.en}</span>
              </>
            ) : (
              <>
                <span className="mq-en">{it.en}</span>
                <Sep />
                <span className="mq-ta" lang="ta">
                  {it.ta}
                </span>
              </>
            )}
            <Sep />
          </span>
        )),
      )}
    </div>
  )
}

export default function Marquee({ items: itemsProp, className = '', single = false }) {
  const wrapRef = useRef(null)
  const trackTop = useRef(null)
  const trackBottom = useRef(null)
  /* one-time loop offset per instance — golden-angle-ish step so no two
     marquees on the page start at the same point in their loop */
  const offsetRef = useRef(null)
  if (offsetRef.current === null) offsetRef.current = (instanceSeq++ * 0.382) % 1

  const items =
    itemsProp ?? menu.flatMap((cat) => cat.items.map((it) => ({ en: it.name.en, ta: it.name.ta })))
  const repeats = itemsProp ? 3 : 1

  useEffect(() => {
    if (prefersReducedMotion()) return undefined
    const wrap = wrapRef.current
    if (!wrap) return undefined

    let io = null
    const ctx = gsap.context(() => {
      /* register the two rows with the shared engine */
      const handles = [trackTop.current, trackBottom.current]
        .filter(Boolean)
        .map((el, i) =>
          registerMarqueeRow({
            el,
            baseDir: i === 0 ? 1 : -1, // row 1 drifts left, row 2 drifts right
            baseSpeed: 74,
            startOffset: (offsetRef.current + i * 0.5) % 1, // rows desynced too
          }),
        )

      /* pause while off-screen — IntersectionObserver, immune to the layout
         recalcs that pins trigger (ScrollTrigger toggles could go stale and
         leave the rows frozen forever). Fires immediately with the current
         intersection state, so the initial state is always correct. */
      io = new IntersectionObserver(
        (entries) => {
          const vis = entries.some((e) => e.isIntersecting)
          handles.forEach((h) => (h.active = vis))
        },
        { rootMargin: '15% 0px' },
      )
      io.observe(wrap)

      /* hover slow-down — desktop pointers only */
      if (window.matchMedia('(pointer: fine)').matches) {
        const rows = wrap.querySelectorAll('.mq-row')
        const onEnter = (e) => {
          const h = handles[Array.prototype.indexOf.call(rows, e.currentTarget)]
          if (h) h.factor = 0.35
        }
        const onLeave = (e) => {
          const h = handles[Array.prototype.indexOf.call(rows, e.currentTarget)]
          if (h) h.factor = 1
        }
        rows.forEach((r) => {
          r.addEventListener('pointerenter', onEnter)
          r.addEventListener('pointerleave', onLeave)
        })
      }

      return () => handles.forEach((h) => h.destroy())
    }, wrap)

    return () => {
      io?.disconnect()
      ctx.revert()
    }
  }, [])

  return (
    <div ref={wrapRef} className="relative" aria-hidden="true">
      <div className={`overflow-hidden ${className}`}>
        <div className="mq-row relative">
          <div ref={trackTop} className="marquee-track">
            <Half items={items} repeats={repeats} />
            <Half items={items} repeats={repeats} ariaHidden />
          </div>
        </div>
        {!single && (
          <div className="mq-row relative border-t border-brass/12">
            {/* row 2 swaps the script order for rhythm */}
            <div ref={trackBottom} className="marquee-track">
              <Half items={items} repeats={repeats} swap />
              <Half items={items} repeats={repeats} swap ariaHidden />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
