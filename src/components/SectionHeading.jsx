import { useEffect, useRef } from 'react'
import { gsap, prefersReducedMotion } from '../lib/scroll'
import SplitWords from './SplitWords'
import { useMotionReady } from '../lib/motionReady'

/**
 * Section heading with the "course" label: small brass numeral + hairline + label,
 * then a large display heading. On scroll the label fades up, the brass hairline
 * draws in (scaleX 0 → 1) and only then the words rise.
 *
 * <SectionHeading label={t.about.label} titleA={t.about.titleA} em={t.about.titleBEm} titleB={t.about.titleB} />
 */
export default function SectionHeading({ label, titleA, em, titleB, tone = 'light', align = 'left', className = '' }) {
  const ref = useRef(null)
  const ready = useMotionReady()
  const color = tone === 'light' ? 'text-ink' : 'text-jasmine'
  const sub = tone === 'light' ? 'text-mute' : 'text-sand'

  useEffect(() => {
    const el = ref.current
    if (!ready || !el || prefersReducedMotion()) return undefined

    const ctx = gsap.context(() => {
      const lab = el.querySelector('[data-sh-label]')
      const line = el.querySelector('[data-sh-line]')
      const tl = gsap.timeline({
        scrollTrigger: { trigger: el, start: 'top 90%', once: true },
        defaults: { ease: 'power3.out', immediateRender: false },
      })
      if (lab) tl.from(lab, { y: 12, autoAlpha: 0, duration: 0.5 }, 0)
      if (line) tl.from(line, { scaleX: 0, duration: 0.55, ease: 'power3.inOut' }, 0.2)
    }, el)

    return () => ctx.revert()
  }, [label, titleA, em, titleB, ready])

  return (
    <div ref={ref} className={`${align === 'center' ? 'text-center' : ''} ${className}`}>
      <p className={`course-label ${sub}`} data-sh-label>
        <span className={tone === 'light' ? 'course-numeral-light' : 'course-numeral'}>{label}</span>
        <span className="inline-block h-px w-8 origin-left bg-brass/50" aria-hidden="true" data-sh-line />
      </p>
      <h2 className={`text-h2 mt-4 ${color}`} data-skew>
        {titleA ? <SplitWords text={titleA} onScroll delay={0.3} /> : null}
        {titleA ? ' ' : null}
        {em ? <span className={tone === 'light' ? 'cinema-section-em-light' : 'cinema-section-em-dark'}><SplitWords text={em} onScroll delay={0.4} /></span> : null}
        {titleB ? <SplitWords text={titleB} onScroll delay={0.5} /> : null}
      </h2>
    </div>
  )
}
