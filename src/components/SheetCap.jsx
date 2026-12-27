/**
 * SheetCap — the curved edge between two colour sheets. Rendered at the top
 * of a sheet (absolutely, above it), filled with THIS sheet's colour, so it
 * bulges gently up over the previous sheet — the same motion language as the
 * Marquee curveTop cap in v4.
 */
export default function SheetCap({ fill = 'var(--color-night)', stroke = true }) {
  return (
    <div className="sheet-cap" aria-hidden="true">
      <svg className="h-full w-full" viewBox="0 0 1440 44" preserveAspectRatio="none">
        <path
          d="M0 44 C 480 0, 960 0, 1440 44 Z"
          fill={fill}
          {...(stroke
            ? {
                stroke: 'rgba(184,134,59,0.35)',
                strokeWidth: '1',
                vectorEffect: 'non-scaling-stroke',
              }
            : {})}
        />
      </svg>
    </div>
  )
}
