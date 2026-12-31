import { useEffect, useRef, useState } from 'react'
import { Pause, Play, ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react'
import { useScrollStory } from '../lib/scrollStory'
import { useLang } from '../i18n/hooks'
import { gsap, scrollToTarget } from '../lib/scroll'
import { Blossom } from '../components/Blossom'

const bowls = [
  [
    50,
    15,
    'Sambar',
    'சாம்பார்',
    'Pour it over the rice while it’s hot. The sharp tamarind gives way to the mellow warmth of dal.',
    'சூடான சாதத்தில் சாம்பார். முதலில் புளியின் சுவை, அடுத்து பருப்பின் இதம்.',
  ],
  [
    83,
    59,
    'Poriyal',
    'பொரியல்',
    'A spoonful of beetroot brings a flash of pink and a little sweetness between bites of sambar rice.',
    'சாம்பார் சாதத்துக்கு இடையே பீட்ரூட் பொரியலின் அழகிய நிறமும் இனிப்பும்.',
  ],
  [
    16,
    38,
    'Payasam',
    'பாயசம்',
    'A sweet pause in a banana-leaf feast. Try a little crisp appalam crumbled over the top.',
    'இலை விருந்தின் இனிய இடைவேளை. பாயசத்தில் சிறிது அப்பளம் நொறுக்கிச் சுவையுங்கள்.',
  ],
  [
    48,
    84,
    'Beans',
    'பீன்ஸ்',
    'Tender green beans and freshly grated coconut bring a gentle crunch to a mouthful of soft rice.',
    'வேகவைத்த பீன்ஸ் மீது தேங்காய்த் துருவல். மென்மையான சாதத்துடன் மொறுமொறுப்பான சுவை.',
  ],
  [
    15,
    60,
    'Potato roast',
    'உருளை வறுவல்',
    'Crisp at the edges, soft in the middle. Save a golden piece for that last spoonful of curd rice.',
    'வெளியே மொறுமொறுப்பு, உள்ளே மென்மை. கடைசி வாய் தயிர் சாதத்துக்கு ஒரு துண்டை எடுத்து வையுங்கள்.',
  ],
  [
    70,
    78,
    'Pachadi',
    'பச்சடி',
    'Cucumber and cool curd take the edge off the spice. A small spoonful is plenty.',
    'வறுவலின் காரத்தைத் தணிக்கும் குளிர்ந்த தயிரும் வெள்ளரியும் சேர்ந்த பச்சடி.',
  ],
]
function serve(root) {
  const tasting = root.querySelector('.tasting')
  gsap.fromTo(
    tasting.querySelector('.wheel-base'),
    { yPercent: 10 },
    {
      yPercent: 0,
      ease: 'power2.out',
      scrollTrigger: { trigger: tasting, start: 'top 95%', end: 'top 42%', scrub: 0.16 },
    },
  )
}
const spices = ['#8a2813', '#74143a', '#834211', '#174332', '#943b17', '#164546']
function Tasting({ ta }) {
  const ref = useRef(null)
  const [step, turn] = useState(0)
  const [paused, pause] = useState(false)
  const [canPlay, allow] = useState(false)
  const touch = useRef(null)
  const i = ((step % 6) + 6) % 6
  const active = ((step % 12) + 12) % 12
  useEffect(() => {
    const el = ref.current,
      main = el.closest('main'),
      motion = matchMedia('(prefers-reduced-motion: reduce)')
    let visible = false
    const sync = () =>
      allow(visible && !motion.matches && !main.classList.contains('quiet') && !document.hidden)
    const observer = new IntersectionObserver(
      ([e]) => {
        visible = e.intersectionRatio >= 0.32
        sync()
      },
      { threshold: [0, 0.32] },
    )
    observer.observe(el)
    motion.addEventListener('change', sync)
    document.addEventListener('visibilitychange', sync)
    main.addEventListener('ambience', sync)
    return () => {
      observer.disconnect()
      motion.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', sync)
      main.removeEventListener('ambience', sync)
    }
  }, [])
  useEffect(() => {
    if (!canPlay || paused) return
    const timer = setTimeout(() => turn((n) => n + 1), 3600)
    return () => clearTimeout(timer)
  }, [step, canPlay, paused])
  return (
    <div
      ref={ref}
      className="tasting"
      role="region"
      aria-label={ta ? 'இலை விருந்து' : 'The banana leaf feast'}
      style={{ backgroundColor: spices[i] }}
      onKeyDown={(e) => {
        if (['ArrowRight', 'ArrowLeft'].includes(e.key)) {
          e.preventDefault()
          turn((n) => n + (e.key === 'ArrowRight' ? 1 : -1))
        }
      }}
    >
      <div
        className="wheel-base"
        onTouchStart={(e) => {
          touch.current = e.touches[0]
        }}
        onTouchEnd={(e) => {
          const start = touch.current,
            end = e.changedTouches[0]
          touch.current = null
          if (!start) return
          const dx = end.clientX - start.clientX
          if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(end.clientY - start.clientY))
            turn((n) => n + (dx < 0 ? 1 : -1))
        }}
      >
        <div className="wheel-wood" />
        <svg className="wheel-letter" viewBox="0 0 500 500" aria-hidden="true">
          <defs>
            <path id="leaf-letter" d="M 25,250 a225,225 0 1,1 450,0 a225,225 0 1,1 -450,0" />
          </defs>
          <text>
            <textPath href="#leaf-letter" textLength="1412" lengthAdjust="spacing">
              {Array(5)
                .fill(ta ? 'மருதீஸ்வரா ✦ மதுரை ✦ ' : 'MARUDHEESWARA ✦ MADURAI ✦ ')
                .join('')}
            </textPath>
          </text>
        </svg>
        <div className="wheel-orbit" style={{ '--turn': -step * 30 + 'deg' }}>
          {[...bowls, ...bowls].map(([x, y, en, tamil], n) => {
            const delta = ((n - active + 18) % 12) - 6
            return (
              <div key={n} className="spoke" style={{ transform: 'rotate(' + n * 30 + 'deg)' }}>
                <button
                  className="little-dish"
                  tabIndex={-1}
                  disabled={Math.abs(delta) > 2}
                  aria-hidden={Math.abs(delta) > 2}
                  aria-label={ta ? tamil : en}
                  aria-pressed={n === active}
                  onClick={() => turn(step + delta)}
                  style={{ '--x': x + '%', '--y': y + '%' }}
                >
                  <span />
                </button>
              </div>
            )
          })}
        </div>
      </div>
      <div className="tasting-copy">
        <p className="small-caps">
          <Blossom />
          {ta ? 'இலை விருந்து' : 'The banana leaf feast'}
        </p>
        <div className="flavour-text" aria-live={paused || !canPlay ? 'polite' : 'off'}>
          <div key={i} className="page-turn">
            <h2>{bowls[i][ta ? 3 : 2]}</h2>
            <p>{bowls[i][ta ? 5 : 4]}</p>
          </div>
        </div>
        <div className="flavour-nav">
          <button
            className="arch-control"
            aria-label={ta ? 'முந்தையது' : 'Previous bowl'}
            onClick={() => turn((n) => n - 1)}
          >
            <ChevronLeft />
          </button>
          <span>0{i + 1} / 06</span>
          <button
            className="arch-control"
            aria-label={ta ? 'அடுத்தது' : 'Next bowl'}
            onClick={() => turn((n) => n + 1)}
          >
            <ChevronRight />
          </button>
          {canPlay && (
            <button
              className="arch-control"
              aria-label={
                ta ? (paused ? 'தொடங்கு' : 'நிறுத்து') : paused ? 'Resume rotation' : 'Pause rotation'
              }
              onClick={() => pause(!paused)}
            >
              {paused ? <Play size={16} /> : <Pause size={16} />}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
function BrassHalo() {
  return (
    <div aria-hidden="true" className="brass-halo">
      <svg viewBox="0 0 600 600" fill="none" stroke="currentColor">
        <circle cx="300" cy="300" r="254" strokeWidth="1.5" />
        <circle cx="300" cy="300" r="261" strokeDasharray="1 6" strokeWidth="3" />
        {Array.from({ length: 48 }, (_, n) => (
          <g key={n} transform={'rotate(' + n * 7.5 + ' 300 300)'}>
            <path d="M300 35 Q275 21 300 3 Q325 21 300 35Z M300 31 Q288 21 300 9 Q312 21 300 31Z" />
            <circle cx="317" cy="22" r="2" fill="currentColor" />
          </g>
        ))}
      </svg>
    </div>
  )
}
function Feast() {
  return (
    <img
      src="/poster/thali.webp"
      srcSet="/poster/thali-s.webp 820w, /poster/thali.webp 1254w"
      sizes="(max-width: 800px) 100vw, 55vw"
      alt=""
      loading="lazy"
      draggable={false}
    />
  )
}
export default function Hero({ ready }) {
  const ref = useRef(null)
  const { lang } = useLang(),
    ta = lang === 'ta'

  useScrollStory(ref, serve, lang)
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setInView(true)
        observer.disconnect()
      }
    })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  const next = () => scrollToTarget('.tasting', { offset: 0 })
  return (
    <section id="feast" className={'poster ' + (ready && inView ? 'printed' : '')} ref={ref}>
      <div className="poster-stage">
        <div className="poster-intro">
          <img
            className="city-art"
            src="/poster/city.webp"
            srcSet="/poster/city-s.webp 820w, /poster/city.webp 1672w"
            sizes="100vw"
            loading="lazy"
            alt=""
          />
          <div className="print-heading">
            <p className="small-caps">
              <i />
              {ta ? 'தூய சைவ உணவகம்' : 'Pure vegetarian dining'}
              <i />
            </p>
            <h2>
              <span>{ta ? 'மதுரை' : 'Madurai'}</span> <em>{ta ? 'ஓர் இலையில்' : 'on a leaf'}</em>
            </h2>
            <p>{ta ? 'மருதீஸ்வரா · சுவைகளின் சங்கமம்' : 'Marudheeswara · A Sangam of Flavours'}</p>
          </div>
          <div className="cover-plate">
            <BrassHalo />
            <div className="thali-turn">
              <Feast />
            </div>
            <div className="rim-light" aria-hidden="true" />
          </div>
          <div className="print-controls">
            <button className="discover" onClick={next}>
              {ta ? 'சுவைகளை அறிக' : 'Explore the thali'}
              <ChevronDown size={18} />
            </button>
          </div>
        </div>
        <Tasting ta={ta} />
      </div>
    </section>
  )
}
