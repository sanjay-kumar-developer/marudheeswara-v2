import loopWhenVisible from '../lib/loopWhenVisible'
import { useRef } from 'react'
import { useScrollStory } from '../lib/scrollStory'
import { gsap } from '../lib/scroll'
import { useLang } from '../i18n/hooks'

function journey(root, desktop) {
  const video = root.querySelector('video')
  const sweep = gsap.timeline({
    scrollTrigger: { trigger: root, start: 'top 78%', end: desktop ? 'top 4%' : 'top 30%', scrub: 0.18 },
  })
  sweep
    .fromTo('.door-left', { rotationY: 0 }, { rotationY: -103, ease: 'power1.inOut' }, 0)
    .fromTo('.door-right', { rotationY: 0 }, { rotationY: 103, ease: 'power1.inOut' }, 0)
    .fromTo('.inside-copy', { opacity: 0.15, y: 48 }, { opacity: 1, y: 0 }, 0.16)

  if (
    !video.canPlayType('video/mp4') ||
    navigator.connection?.saveData ||
    new URLSearchParams(location.search).get('q') === 'low'
  )
    return
  if (!desktop) return loopWhenVisible(root, video, '/madurai.mp4')
  root.classList.add('scrubbing')
  let target = 0
  // Seek once per decoded frame. Always catch up to the last requested position.
  const seek = () => {
    if (video.seeking || !Number.isFinite(video.duration) || video.error) return
    const time = target * (video.duration - 0.06)
    if (Math.abs(time - video.currentTime) > 0.045) video.currentTime = time
  }
  const loaded = () => {
    video.classList.add('decoded')
    seek()
  }
  video.addEventListener('loadeddata', loaded)
  video.addEventListener('seeked', seek)
  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        observer.disconnect()
        video.src = '/madurai.mp4'
        video.load()
      }
    },
    { rootMargin: '550px' },
  )
  observer.observe(root)
  const state = { p: 0 }
  gsap.to(state, {
    p: 1,
    ease: 'none',
    scrollTrigger: { trigger: root, start: 'top 25%', end: 'bottom 94%', scrub: 0.18 },
    onUpdate() {
      target = state.p
      seek()
      root.style.setProperty('--travel', target)
    },
  })
  return () => {
    observer.disconnect()
    video.removeEventListener('loadeddata', loaded)
    video.removeEventListener('seeked', seek)
    video.classList.remove('decoded')
    root.classList.remove('scrubbing')
    video.removeAttribute('src')
    video.load()
  }
}
export default function Passage() {
  const ref = useRef(null)
  const { lang } = useLang()
  const ta = lang === 'ta'
  useScrollStory(ref, journey)
  return (
    <section className="passage" ref={ref}>
      <div className="passage-stage">
        <div className="doors" aria-hidden="true">
          <div className="door-left" />
          <div className="door-right" />
        </div>
        <video muted playsInline preload="auto" aria-hidden="true" />
        <div className="inside-copy">
          <p className="chapter-tag">{ta ? 'ஐயர் பங்களா' : 'Iyer Bungalow'}</p>
          <h2 className="house-title">
            {ta ? 'உள்ளே ' : 'Step '}
            <em>{ta ? 'வாருங்கள்' : 'inside'}</em>
          </h2>
        </div>
        <div className="film-line" aria-hidden="true" />
      </div>
    </section>
  )
}
