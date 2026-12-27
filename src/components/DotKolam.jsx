import { useMemo } from 'react'

/**
 * DotKolam — a proper animated pulli (dot) kolam drawn in SVG.
 *
 * A 5×5 dot lattice woven with interlaced semicircle strands (kambi kolam
 * chain weave): every pair of adjacent dots is joined by a half-circle that
 * alternates its bulge in a checkerboard pattern, plus a rounded padi frame.
 * The strands draw themselves, staggered, when the kolam scrolls into view —
 * stroke-dashoffset transitions only, so reduced-motion users simply see the
 * finished kolam (transitions collapse to ~0ms globally).
 *
 * Original pattern, brand palette, no religious symbolism — the same rules
 * as KolamDivider, but a full drawing rather than a strip.
 */
export default function DotKolam({ className = '', dot = 'var(--color-kumkum)', strand = 'var(--color-brass)', frame = 'var(--color-turmeric)' }) {
  const inView = true

  /* geometry — 5×5 lattice on a 320 viewBox, centred at 160,160 */
  const S = 56 // dot spacing
  const R = S / 2 // arc radius
  const C = 160
  const N = 5

  const { arcs, dots, framePath } = useMemo(() => {
    const px = (i) => C + (i - (N - 1) / 2) * S
    const py = (r) => C + (r - (N - 1) / 2) * S
    const dotsList = []
    for (let r = 0; r < N; r += 1) for (let i = 0; i < N; i += 1) dotsList.push([px(i), py(r)])

    const arcList = []
    /* horizontal pairs — bulge alternates up/down like a woven chain */
    for (let r = 0; r < N; r += 1) {
      for (let i = 0; i < N - 1; i += 1) {
        const up = (r + i) % 2 === 0
        const x1 = px(i)
        const x2 = px(i + 1)
        const y = py(r)
        arcList.push(`M ${x1} ${y} A ${R} ${R} 0 0 ${up ? 0 : 1} ${x2} ${y}`)
      }
    }
    /* vertical pairs — bulge alternates left/right */
    for (let r = 0; r < N - 1; r += 1) {
      for (let i = 0; i < N; i += 1) {
        const left = (r + i) % 2 === 0
        const y1 = py(r)
        const y2 = py(r + 1)
        const x = px(i)
        arcList.push(`M ${x} ${y1} A ${R} ${R} 0 0 ${left ? 0 : 1} ${x} ${y2}`)
      }
    }
    /* rounded padi frame enclosing the lattice */
    const o = S * 1.05
    const pad = `M ${C - o + 16} ${C - o} H ${C + o - 16} A 16 16 0 0 1 ${C + o} ${C - o + 16} V ${C + o - 16} A 16 16 0 0 1 ${C + o - 16} ${C + o} H ${C - o + 16} A 16 16 0 0 1 ${C - o} ${C + o - 16} V ${C - o + 16} A 16 16 0 0 1 ${C - o + 16} ${C - o}`
    return { arcs: arcList, dots: dotsList, framePath: pad }
  }, [R, S])

  return (
    <div className={className} aria-hidden="true">
      <svg viewBox="0 0 320 320" width="100%" fill="none" className="overflow-visible">
        {/* padi frame draws first */}
        <path
          d={framePath}
          stroke={frame}
          strokeWidth="1.6"
          strokeLinecap="round"
          style={{
            strokeDasharray: 780,
            strokeDashoffset: inView ? 0 : 780,
            transition: 'stroke-dashoffset 1.6s cubic-bezier(0.65, 0.05, 0.36, 1) 0.1s',
          }}
        />
        {/* woven strands — staggered half-circles */}
        {arcs.map((d, k) => (
          <path
            key={k}
            d={d}
            stroke={strand}
            strokeWidth="2.1"
            strokeLinecap="round"
            style={{
              strokeDasharray: 92,
              strokeDashoffset: inView ? 0 : 92,
              transition: `stroke-dashoffset 0.9s cubic-bezier(0.65, 0.05, 0.36, 1) ${0.55 + (k % 8) * 0.12}s, opacity 0.5s ease ${0.55 + (k % 8) * 0.12}s`,
              opacity: inView ? 0.92 : 0,
            }}
          />
        ))}
        {/* the pulli dots appear as the strands pass them */}
        {dots.map(([x, y], k) => (
          <circle
            key={`d${k}`}
            cx={x}
            cy={y}
            r="2.6"
            fill={dot}
            style={{ opacity: inView ? 0.85 : 0, transition: `opacity 0.6s ease ${0.35 + (k % 7) * 0.14}s` }}
          />
        ))}
      </svg>
    </div>
  )
}
