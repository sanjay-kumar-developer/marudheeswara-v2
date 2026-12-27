import { useEffect, useRef, useState } from 'react'

/**
 * Kolam-inspired divider: a dot grid with one looping line, drawn on scroll.
 * Original pattern — dots + a weaving curve, no religious symbolism.
 */
export default function KolamDivider({ className = '', tone = 'light' }) {
  const ref = useRef(null)
  const [inView, setInView] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setInView(true)
          io.disconnect()
        }
      },
      { rootMargin: '0px 0px -12% 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const ink = tone === 'light' ? 'var(--color-brass)' : 'var(--color-brass)'

  return (
    <div ref={ref} className={`flex items-center justify-center gap-4 py-2 ${className}`} aria-hidden="true">
      <span className="h-px flex-1 max-w-[120px] bg-current opacity-20" style={{ color: ink }} />
      <svg
        width="132"
        height="44"
        viewBox="0 0 132 44"
        fill="none"
        className="overflow-visible"
        style={{ color: ink }}
      >
        {/* dots */}
        {[[24, 22], [54, 22], [78, 22], [108, 22], [40, 10], [66, 10], [92, 10], [40, 34], [66, 34], [92, 34]].map(
          ([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="1.7" fill="currentColor" opacity={inView ? 0.75 : 0} style={{ transition: 'opacity .8s ease 1.1s' }} />
          ),
        )}
        {/* weaving line */}
        <path
          d="M6 22 C 14 22, 16 12, 24 12 C 32 12, 32 22, 40 22 C 48 22, 46 10, 54 10 C 62 10, 60 22, 66 22 C 72 22, 70 10, 78 10 C 86 10, 84 22, 92 22 C 100 22, 98 32, 108 32 C 118 32, 120 22, 126 22"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          className="kolam-stroke"
          style={{
            ['--len']: '520',
            strokeDashoffset: inView ? 0 : 520,
            transition: 'stroke-dashoffset 1.5s cubic-bezier(0.65, 0.05, 0.36, 1)',
          }}
        />
      </svg>
      <span className="h-px flex-1 max-w-[120px] bg-current opacity-20" style={{ color: ink }} />
    </div>
  )
}
