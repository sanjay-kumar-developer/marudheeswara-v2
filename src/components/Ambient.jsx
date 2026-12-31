import { useEffect, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { useLang } from '../i18n/hooks'
import { Blossom } from './Blossom'

export function Kolam() {
  return (
    <svg
      viewBox="-106 -106 212 212"
      aria-hidden="true"
      className="kolam-wheel"
      fill="none"
      stroke="currentColor"
      strokeWidth=".9"
    >
      {Array.from({ length: 8 }, (_, i) => (
        <g key={i} transform={'rotate(' + 45 * i + ')'}>
          <path d="M0 -8 C-12 -31 -49 -38 -19 -59 S10 -90 0 -99 C-10 -90 -11 -79 19 -59 S12 -31 0 -8 Z" />
          <path d="M0 -19 Q-30 -48 0 -70 Q30 -48 0 -19Z" />
          <circle cy="-48" r="3" fill="currentColor" />
          <circle cy="-83" r="2" />
        </g>
      ))}
      <circle r="6" />
    </svg>
  )
}

export function Air() {
  return (
    <div className="evening-air" aria-hidden="true">
      <div className="sun-haze" />
      <div className="swifts">
        {[
          [0, 16, 17],
          [30, 0, 23],
          [52, 24, 14],
          [88, 13, 20],
          [103, 44, 12],
        ].map(([x, y, w], i) => (
          <svg key={x} viewBox="0 0 36 18" style={{ left: x, top: y, width: w, '--beat': -(i * 0.29) + 's' }}>
            <path d="M18 16Q12 8 0 3Q13 3 18 12Q24 4 36 4Q24 9 18 16Z" />
          </svg>
        ))}
      </div>
    </div>
  )
}
const lines = [
  ['மதுரை', 'Madurai'],
  ['மல்லிகை', 'Jasmine'],
  ['திண்ணை', 'Thinnai'],
  ['விருந்தோம்பல்', 'Hospitality'],
  ['இலை விருந்து', 'Banana leaf feast'],
]
export default function Ambient({ stage }) {
  const { lang } = useLang()
  const [paused, toggle] = useState(false)
  useEffect(() => {
    const root = stage.current
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach(({ target, isIntersecting }) => target.classList.toggle('nearby', isIntersecting)),
      { rootMargin: '60px' },
    )
    for (const node of root.querySelectorAll(
      ':scope > section,.loom,.poster-intro,.tasting,.room-strip,.venue-signature-panel',
    ))
      io.observe(node)
    return () => io.disconnect()
  }, [stage])
  useEffect(() => {
    const root = stage.current
    root.classList.toggle('quiet', paused)
    root.dispatchEvent(new Event('ambience'))
    return () => root.classList.remove('quiet')
  }, [paused, stage])
  const label =
    lang === 'ta'
      ? paused
        ? 'இயக்கத்தைத் தொடங்கு'
        : 'இயக்கத்தை நிறுத்து'
      : paused
        ? 'Resume ambient motion'
        : 'Pause ambient motion'
  return (
    <>
      <div aria-hidden="true" className={'gold-dust' + (paused ? ' still' : '')}>
        <div className="lamp-wash" />
        <div className="lamp-wash second-glow" />
        {Array.from({ length: 10 }, (_, n) => (
          <span
            key={'petal-' + n}
            className="malli-petal"
            style={{
              left: (n % 2 ? 83 + (n * 7) % 16 : 2 + (n * 7) % 16) + '%',
              width: 7 + (n * 5) % 9 + 'px',
              animationDuration: 12 + (n * 3) % 7 + 's',
              animationDelay: -(n * 3.53) + 's',
              '--breeze': (n % 2 ? -1 : 1) * (24 + (n * 13) % 56) + 'px',
            }}
          />
        ))}
        {Array.from({ length: 36 }, (_, i) => (
          <i
            key={i}
            style={{
              left: ((i * 37) % 100) + '%',
              top: ((i * 71) % 109) + '%',
              width: (i % 5 === 0 ? 5 : 2 + (i % 3)) + 'px',
              animationDuration: 6 + (i % 6) + 's',
              animationDelay: -(i * 2.31) + 's',
              '--drift': (i % 2 ? -1 : 1) * (24 + i * 1.8) + 'px',
            }}
          />
        ))}
      </div>
      <div className="loom">
        <div className="woven-line" aria-hidden="true">
          {[0, 1].map((index) => (
            <div className="repeat" key={index}>
              {[...lines, ...lines].map(([ta, en], n) => (
                <span key={n}>
                  <Blossom />
                  <b lang="ta">{ta}</b>
                  <em lang="en">{en}</em>
                </span>
              ))}
            </div>
          ))}
        </div>
        <button aria-label={label} title={label} onClick={() => toggle((v) => !v)}>
          {paused ? <Play size={15} /> : <Pause size={15} />}
        </button>
      </div>
    </>
  )
}
