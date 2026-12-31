import { Air, Kolam } from '../components/Ambient'
import { useRef } from 'react'
import { ArrowDown } from 'lucide-react'
import { useLang } from '../i18n/hooks'
import { useScrollStory } from '../lib/scrollStory'
import { gsap, scrollToTarget } from '../lib/scroll'

import loopWhenVisible from '../lib/loopWhenVisible'

// Optional silent full-bleed footage. Keep the skyline underneath until playback starts.
const footage = import.meta.env.VITE_HERO_VIDEO
function dawn(root, desktop) {
  const timeline = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: root, start: 'top top', end: 'bottom top', scrub: 0.32 },
  })
  timeline
    .to('.skyline', { scale: 1.12, yPercent: desktop ? 12 : 6, duration: 1 }, 0)
    .to('.dawn-copy', { yPercent: -18, opacity: 0, duration: 0.6 }, 0.12)
    .to('.kolam-wheel', { rotation: 45, duration: 1 }, 0)
  if (footage && !navigator.connection?.saveData && !location.search.includes('q=low'))
    return loopWhenVisible(root, root.querySelector('video'), footage)
}
export default function Heritage({ ready }) {
  const ref = useRef(null)
  const { lang } = useLang(),
    ta = lang === 'ta'
  useScrollStory(ref, dawn, lang)
  return (
    <section id="hero" className={'dawn ' + (ready ? 'daybreak' : '')} ref={ref}>
      <img
        className="skyline"
        fetchPriority="high"
        src="/images/hero-madurai.webp"
        srcSet="/images/hero-madurai-800.webp 800w, /images/hero-madurai.webp 1672w"
        sizes="100vw"
        alt={ta ? 'மாலை ஒளியில் மதுரை' : 'Madurai’s illuminated temple towers at dusk'}
      />
      {footage && <video className="skyline" muted playsInline preload="none" aria-hidden="true" />}
      <Air />
      <Kolam />
      <div className="dawn-copy">
        <p className="dawn-mark" lang="ta">
          மதுரை <i /> மருதீஸ்வரா
        </p>
        <h1>
          {ta ? 'மதுரையின்' : 'The heart of'}
          <em>{ta ? 'மரபு' : 'Madurai'}</em>
        </h1>
        <p className="dawn-line">
          {ta
            ? 'மருதீஸ்வராவில் மதுரையின் விருந்தோம்பலும் சைவ விருந்தும் ஒன்றாகச் சந்திக்கின்றன.'
            : 'At Marudheeswara, every vegetarian feast begins with a Madurai welcome.'}
        </p>
        <div className="dawn-links">
          <button onClick={() => scrollToTarget('#soil', { offset: 0 })}>
            {ta ? 'எங்கள் மரபு' : 'Our heritage'} <ArrowDown size={18} />
          </button>
        </div>
      </div>
    </section>
  )
}
