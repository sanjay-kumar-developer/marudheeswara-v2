import { useEffect, useRef } from 'react'

/** Fixed film grain — pointer-events: none, 3-4% opacity. */
export function GrainOverlay() {
  return <div className="grain-overlay" aria-hidden="true" />
}

/** Fixed, compositor-friendly progress across the entire page. */
export function ScrollProgress() {
  const ref = useRef(null)

  useEffect(() => {
    let raf = 0
    let max = 0
    const el = ref.current
    const update = () => {
      const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
      el.style.transform = `scaleX(${p})`
      raf = 0
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    const measure = () => {
      max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
      onScroll()
    }
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    observer?.observe(document.body)
    observer?.observe(document.documentElement)
    measure()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', measure)
    return () => {
      observer?.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', measure)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <div aria-hidden="true" className="cinema-progress">
      <div ref={ref} className="cinema-progress-fill" data-scroll-progress />
    </div>
  )
}

/**
 * Brass cursor companion: a dot + a lagging ring that grows over interactive
 * elements. Fine pointers only; the native cursor stays visible by design.
 */
export function CustomCursor() {
  const dotRef = useRef(null)
  const ringRef = useRef(null)

  useEffect(() => {
    if (!window.matchMedia('(pointer: fine)').matches) return undefined
    const dot = dotRef.current
    const ring = ringRef.current
    if (!dot || !ring) return undefined

    let mx = -100
    let my = -100
    let rx = -100
    let ry = -100
    let raf = 0
    let visible = false

    const onMove = (e) => {
      mx = e.clientX
      my = e.clientY
      if (!visible) {
        visible = true
        dot.style.opacity = '1'
        ring.style.opacity = '1'
        rx = mx
        ry = my
      }
    }
    const onLeave = () => {
      visible = false
      dot.style.opacity = '0'
      ring.style.opacity = '0'
    }

    const onOver = (e) => {
      const t = e.target
      const interactive = t.closest?.('a, button, [role="button"], input, select, textarea, [data-cursor-grow]')
      ring.classList.toggle('cursor-grow', !!interactive)
    }

    const loop = () => {
      rx += (mx - rx) * 0.16
      ry += (my - ry) * 0.16
      dot.style.transform = `translate3d(${mx}px, ${my}px, 0)`
      ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`
      raf = requestAnimationFrame(loop)
    }

    window.addEventListener('mousemove', onMove, { passive: true })
    document.addEventListener('mouseleave', onLeave)
    document.addEventListener('mouseover', onOver, { passive: true })
    raf = requestAnimationFrame(loop)

    return () => {
      window.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseleave', onLeave)
      document.removeEventListener('mouseover', onOver)
      cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <>
      <div
        ref={ringRef}
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-[90] hidden h-8 w-8 -ml-4 -mt-4 rounded-full border border-brass/70 opacity-0 transition-[opacity,transform] duration-300 [pointer-events:none] md:block cursor-companion"
      >
        <style>{`
          .cursor-companion { transition: opacity .3s ease, width .25s ease, height .25s ease, margin .25s ease, border-color .25s ease; }
          .cursor-companion.cursor-grow { width: 52px; height: 52px; margin: -26px 0 0 -26px; border-color: var(--color-turmeric); }
          @media (prefers-reduced-motion: reduce) { .cursor-companion { display: none; } }
        `}</style>
      </div>
      <div
        ref={dotRef}
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-[90] hidden h-1.5 w-1.5 -ml-[3px] -mt-[3px] rounded-full bg-turmeric opacity-0 md:block"
      />
    </>
  )
}
