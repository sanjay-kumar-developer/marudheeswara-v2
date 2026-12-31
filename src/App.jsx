import Ambient from "./components/Ambient"
import Heritage from './sections/Heritage'
import useChapters from "./lib/useChapters"
import { useRef, useEffect, useLayoutEffect, useState } from 'react'
import { LanguageProvider } from './i18n/LanguageProvider'
import { useLang } from './i18n/hooks'
import { OrderProvider } from './components/order/OrderContext'
import { SiteDataProvider } from './hooks/SiteDataProvider'
import { useSiteData } from './hooks/useSiteData'
import { initScroll, destroyScroll, ScrollTrigger } from './lib/scroll'
import { refreshAfterAssets } from './lib/motion'
import { MotionReadyContext } from './lib/motionReady'
import { ScrollProgress } from './components/Chrome'
import Preloader from './components/Preloader'
import Header from './components/Header'
import Footer from './components/Footer'
import StickyBar from './components/StickyBar'
import { OrderPill, OrderDrawer } from './components/order/OrderBuilder'
import Hero from './sections/Hero'
import Soil from './sections/Soil'
import Passage from './sections/Passage'
import Gallery from './sections/Gallery'
import Hospitality from './sections/Hospitality'
import Culinary from './sections/Culinary'
import Beyond from './sections/Beyond'
import Promotions from './sections/Promotions'
import Reviews from './sections/Reviews'


function AppShell() {
  const chapters=useRef(null)
  const { t, lang } = useLang()
  const { promotions, reviews } = useSiteData()
  const [heroReady, setHeroReady] = useState(false)
  const [motionReady, setMotionReady] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)

  /* Lenis + GSAP wiring — layout effect so every child's passive effect
     (preloader stop, marquee engine, velocity tap) finds Lenis ready. */
  useLayoutEffect(() => {
    initScroll()
    refreshAfterAssets()
    return destroyScroll
  }, [])

  /* Tamil runs on roomier line-height — section heights shift on toggle, so
     recalculate every trigger once the swap settles. */
  useEffect(() => {
    const id = requestAnimationFrame(() => ScrollTrigger.refresh())
    return () => cancelAnimationFrame(id)
  }, [lang, motionReady, promotions.length, reviews.length])

  return (
    <MotionReadyContext.Provider value={motionReady}>
      <a href="#main" className="skip-link">
        {t.common.skip}
      </a>

      <svg aria-hidden="true" width="0" height="0" style={{position:'absolute'}}>
        <filter id="tamil-ink" colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 .95  0 0 0 0 .84  0 -1.95 0 0 1.57"/>
        </filter>
      </svg>
      <Preloader onDone={() => setHeroReady(true)} onExit={() => setMotionReady(true)} />
      <ScrollProgress />

      <Header />

      <main id="main" ref={chapters} className="relative z-10">
        <ChapterMotion stage={chapters} revision={lang+promotions.length+":"+reviews.length}/>
        <Heritage ready={heroReady} />
        <Ambient stage={chapters} />
        <Soil />
        <Passage />
        <Hospitality />
        <Hero ready={heroReady} />
        <Culinary />
        <Gallery />
        <Promotions />
        <Reviews />
        <Beyond />
      </main>

      {/* under the main sheet — the footer reveals as the content slides up */}
      <div className="relative z-[2]">
        <Footer />
      </div>

      <StickyBar />
      <OrderPill open={drawerOpen} onOpen={() => setDrawerOpen(true)} />
      <OrderDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </MotionReadyContext.Provider>
  )
}

export default function App() {
  return (
    <LanguageProvider>
      <SiteDataProvider>
        <OrderProvider>
          <AppShell />
        </OrderProvider>
      </SiteDataProvider>
    </LanguageProvider>
  )
}

function ChapterMotion({stage,revision}){useChapters(stage,revision);return null}
