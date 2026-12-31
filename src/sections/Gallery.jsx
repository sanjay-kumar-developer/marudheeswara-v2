import { Kolam } from '../components/Ambient'
import { useRef, useState, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { Expand } from 'lucide-react'
import { useLang } from '../i18n/hooks'
import { useScrollStory, enter } from '../lib/scrollStory'
import { gsap } from '../lib/scroll'
import Lightbox from '../components/Lightbox'
import { venuePhotos } from '../data/venue'
function galleryMotion(root, desktop) {
  const strip = root.querySelector('.room-strip')
  enter(root, root.querySelectorAll('h2,.chapter-tag'))
  if (desktop)
    gsap.fromTo(
      strip,
      { rotateX: 10, scale: 0.89 },
      {
        scale: 1,
        rotateX: 0,
        ease: 'none',
        scrollTrigger: { trigger: strip, start: 'top bottom', end: 'center 62%', scrub: 0.5 },
      },
    )
}
export default function Gallery() {
  const [index, setIndex] = useState(-1)
  const [focus, setFocus] = useState(0)
  const ref = useRef(null)
  const { lang } = useLang()
  const ta = lang === 'ta'
  const close = useCallback(() => setIndex(-1), [])
  useScrollStory(ref, galleryMotion, lang)
  return (
    <section className="room-gallery" id="gallery" ref={ref}>
      <span className="giant-type" aria-hidden="true">
        மருதீஸ்வரா
      </span>
      <div className="chapter-tag">{ta ? 'காட்சிகள்' : 'Gallery'}</div>
      <h2 className="house-title">
        {ta ? 'எங்கள் ' : 'Around the '}
        <em>{ta ? 'உணவுக்கூடம்' : 'dining room'}</em>
      </h2>
      <div className="room-strip">
        {venuePhotos.map(({ id, image, caption }, i) => (
          <button
            key={id}
            className={focus === i ? 'focused' : ''}
            onMouseEnter={() => setFocus(i)}
            onFocus={() => setFocus(i)}
            onClick={() => setIndex(i)}
          >
            <img src={image.src} alt={image.alt[lang]} loading="lazy" />
            <span>
              <Expand size={22} />
            </span>
            <strong>{caption[lang]}</strong>
          </button>
        ))}
        <figure className="coffee-loop">
          <img
            src="/images/coffee-dark-800.webp"
            alt={ta ? 'ஃபில்டர் காபி' : 'South Indian filter coffee'}
            loading="lazy"
          />
          <svg viewBox="0 0 260 260" aria-hidden="true">
            {[132, 148, 161].map((x) => (
              <path
                key={x}
                transform={'translate(' + x + ' 118)'}
                d="M0 10 C-18 -15 21 -25 0 -47 S-2 -76 8 -101"
              />
            ))}
          </svg>
          <figcaption>{ta ? 'இன்னொரு காபி?' : 'One more coffee?'}</figcaption>
        </figure>
        <div className="gallery-card">
          <Kolam />
          <span lang="ta">வணக்கம்</span>
        </div>
      </div>
      {index >= 0 &&
        createPortal(
          <Lightbox photos={venuePhotos} index={index} onClose={close} onNavigate={setIndex} />,
          document.body,
        )}
    </section>
  )
}
