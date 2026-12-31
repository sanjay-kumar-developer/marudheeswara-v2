import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Expand, Pause, Play, X } from 'lucide-react'
import { useSiteData } from '../hooks/useSiteData'
import { useLang, useL } from '../i18n/hooks'
import { useMotionReady } from '../lib/motionReady'
import { getLenis } from '../lib/scroll'

/** Curved 3D ribbon: one transform-only loop, no WebGL and no React state per frame.
 * It runs only in view and after the intro. Reduced motion uses a native rail. */
export default function Promotions() {
  const { promotions: allPromotions } = useSiteData()
  const { lang } = useLang()
  const L = useL()
  const ready = useMotionReady()
  const ta = lang === 'ta'
  const [filter,setFilter] = useState('all')
  const promotions=useMemo(()=>allPromotions.filter(p=>filter==='all'||p.category===filter||(filter==='dish'&&p.category==='highlight')),[allPromotions,filter])
  const filters=[['all',ta?'அனைத்தும்':'All'],['dish',ta?'சிறப்பு உணவுகள்':'Special dishes'],['event',ta?'நிகழ்வுகள்':'Events'],['occasion',ta?'விசேஷங்கள்':'Occasions'],['offer',ta?'சலுகைகள்':'Food offers']]
  const rail = useRef(null)
  const controller = useRef(null)
  const offset = useRef(0)
  const [paused, setPaused] = useState(false)
  const [detailId, setDetailId] = useState(null)
  const detailRef = useRef(null)
  const detailOpen = useRef(false)
  const detail = promotions.find(p=>p.id===detailId)
  const showingDetail = Boolean(detail)
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const pauseRef = useRef(false)
  const cards = useMemo(() => {
    if (!promotions.length) return []
    return Array.from({length:Math.max(1,Math.ceil(10/promotions.length))},(_,i)=>promotions.map(p=>({...p,copy:i}))).flat()
  },[promotions])
  const label = p => ({offer:ta?'சலுகை':'Offer',event:ta?'நிகழ்வு':'Event',occasion:ta?'விசேஷம்':'Occasion',dish:ta?'சிறப்பு உணவு':'Special dish',highlight:ta?'சிறப்பு':'Highlight'}[p.category])

  useLayoutEffect(() => {
    const el=rail.current
    if (!el || !cards.length) return undefined
    const media=window.matchMedia('(prefers-reduced-motion: reduce)')
    const change=()=>setReduced(media.matches)
    media.addEventListener('change',change)
    if (reduced) return ()=>media.removeEventListener('change',change)

    const nodes=Array.from(el.querySelectorAll('[data-promo-card]'))
    let width=0, cardWidth=0, step=0, span=0, frame=0, last=0, inView=false, hovering=false
    const wrap=(x,m)=>((x%m)+m)%m
    const draw=()=>{
      if (!span) return
      for(let i=0;i<nodes.length;i++){
        const x=wrap(i*step-offset.current+span/2,span)-span/2
        const shown=Math.abs(x)<width/2+cardWidth
        const n=nodes[i]
        n.style.visibility=shown?'visible':'hidden'
        if(!shown) continue
        const arc=Math.max(-1,Math.min(1,x/Math.max(width*.58,1)))
        const depth=-82*arc*arc
        n.style.zIndex=String(Math.round((1-Math.abs(arc))*100))
        n.style.transform=`translate3d(${(x-cardWidth/2).toFixed(1)}px,${(22*arc*arc).toFixed(1)}px,${depth.toFixed(1)}px) rotateY(${(-18*arc).toFixed(1)}deg) rotateZ(${(3*arc).toFixed(1)}deg)`
      }
    }
    const running=()=>ready && inView && !document.hidden && !pauseRef.current && !hovering && !detailOpen.current
    let lastY=window.scrollY, boost=0
    const tick=t=>{
      frame=0
      if(!running()) { last=0; return }
      if(last){
        const dt=Math.min(40,t-last)
        boost=Math.min(14,boost*.86+Math.abs(window.scrollY-lastY)*.17)
        offset.current=wrap(offset.current+dt*.042+boost,span||1)
      }
      lastY=window.scrollY
      last=t
      draw()
      frame=requestAnimationFrame(tick)
    }
    const sync=()=>{
      if(running() && !frame) { last=0;frame=requestAnimationFrame(tick) }
      if(!running() && frame) { cancelAnimationFrame(frame);frame=0;last=0 }
    }
    const measure=()=>{
      width=el.clientWidth
      cardWidth=nodes[0]?.offsetWidth||0
      step=cardWidth+44
      span=step*nodes.length
      draw()
    }
    el.dataset.arc='true'
    measure()
    const resize=new ResizeObserver(measure); resize.observe(el)
    const observer=new IntersectionObserver(([e])=>{inView=e.isIntersecting;sync()},{threshold:0.04})
    observer.observe(el)
    const enter=e=>{if(e.pointerType==='mouse'){hovering=true;sync()}}
    const leave=()=>{hovering=false;sync()}
    el.addEventListener('pointerenter',enter)
    el.addEventListener('pointerleave',leave)
    document.addEventListener('visibilitychange',sync)
    controller.current={sync,move:direction=>{if(span)offset.current=wrap(offset.current+direction*step,span);draw()},center:()=>promotions[wrap(Math.round(offset.current/step),promotions.length)]?.id}
    return ()=>{
      cancelAnimationFrame(frame); observer.disconnect();resize.disconnect()
      document.removeEventListener('visibilitychange',sync)
      media.removeEventListener('change',change)
      el.removeEventListener('pointerenter',enter);el.removeEventListener('pointerleave',leave)
      delete el.dataset.arc
      nodes.forEach(n=>{n.style.transform='';n.style.visibility='';n.style.zIndex=''})
      controller.current=null
    }
  },[cards,ready,reduced,promotions])

  const toggle=()=>{
    pauseRef.current=!pauseRef.current
    setPaused(pauseRef.current)
    controller.current?.sync()
  }
  const move=n=>{
    if(controller.current) controller.current.move(n)
    else rail.current?.scrollBy({left:n*((rail.current.querySelector('[data-promo-card]')?.offsetWidth||280)+24),behavior:'instant'})
  }
  useEffect(()=>{
    if(!showingDetail) return undefined
    const dialog=detailRef.current
    const overflow=document.body.style.overflow
    detailOpen.current=true
    controller.current?.sync()
    dialog?.showModal()
    document.body.style.overflow='hidden'
    getLenis()?.stop()
    return ()=>{
      dialog?.close()
      document.body.style.overflow=overflow
      getLenis()?.start()
      detailOpen.current=false
      controller.current?.sync()
    }
  },[showingDetail])
  const navigateDetail=direction=>{
    const index=promotions.findIndex(p=>p.id===detailId)
    setDetailId(promotions[(index+direction+promotions.length)%promotions.length]?.id??null)
  }
  const openCurrent=()=>{
    setDetailId(controller.current?.center()??promotions[0]?.id??null)
  }
  // An intentionally empty live carousel never resurrects the demo cards.
  if (!allPromotions.length) return <div id="updates" hidden />
  return (
    <section id="updates" className="promotions-section" aria-labelledby="updates-title">
      <div className="promotions-heading">
        <div>
          <p className="promotions-kicker">{ta?'மருதீஸ்வராவில் என்ன புதிது?':"What's on at Marudheeswara"}</p>
          <h2 id="updates-title">{ta?'கொண்டாடும்':'Moments to'} <em>{ta?'தருணங்கள்.':'savour.'}</em></h2>
        </div>
        <div className="promotions-right">
          <p>{ta?'நிகழ்வுகள், சலுகைகள் மற்றும் எங்கள் சமையலறையின் செய்திகள்.':'Events, offers and stories from our kitchen.'}</p>
          <div className="promo-controls" aria-label={ta?'காட்சி கட்டுப்பாடுகள்':'Carousel controls'}>
            <button type="button" disabled={!promotions.length} onClick={()=>move(-1)} aria-label={ta?'முந்தையது':'Previous banner'}><ArrowLeft size={19}/></button>
            {!reduced && <button type="button" onClick={toggle} aria-label={paused?(ta?'காட்சியை இயக்கு':'Play carousel'):(ta?'காட்சியை நிறுத்து':'Pause carousel')} aria-pressed={paused}>{paused?<Play size={17}/>:<Pause size={17}/>}</button>}
            <button type="button" disabled={!promotions.length} onClick={()=>move(1)} aria-label={ta?'அடுத்தது':'Next banner'}><ArrowRight size={19}/></button>
            <button type="button" disabled={!promotions.length} onClick={openCurrent} aria-label={ta?'முழுக் காட்சி':'View banner details'} title={ta?'முழுக் காட்சி':'View banner details'}><Expand size={17}/></button>
          </div>
        </div>
      </div>
      <div className="promo-filters" aria-label={ta?'வகைகள்':'Explore by category'}>{filters.map(([id,label])=><button key={id} aria-pressed={filter===id} onClick={()=>{offset.current=0;setDetailId(null);setFilter(id)}}>{label}</button>)}</div>
      {!promotions.length && <p className="promo-empty">{ta?'இந்த வகையில் தற்போது அறிவிப்புகள் இல்லை.':'Nothing announced in this category just yet.'}</p>}
      <ul className="sr-only">{promotions.map(p=><li key={p.id}>{label(p)}{p.sample?(ta?' — மாதிரி':' — sample preview'):''}: {L(p.title)}. {L(p.description)}</li>)}</ul>
      <div className="promo-viewport" ref={rail}>
        {cards.map(p=><article key={p.id+'-'+p.copy} data-promo-card data-copy={p.copy} className="promo-card" aria-hidden="true" onClick={()=>setDetailId(p.id)}>
          <div className={p.sample?"promo-image":"promo-image promo-image-poster"}>
            <img src={p.image} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable="false" onError={e=>{e.currentTarget.style.visibility='hidden'}}/>
            <span className="promo-category">{label(p)}</span>
            {p.sample&&<span className="promo-sample">{ta?'மாதிரி':'Sample preview'}</span>}
          </div>
          <div className="promo-caption"><h3>{L(p.title)}</h3>{L(p.description)&&<p>{L(p.description)}</p>}</div>
        </article>)}
      </div>
      {promotions.some(p=>p.sample)&&<p className="promo-demo-note">{ta?'மாதிரிப் படங்கள் மட்டுமே. இவை உறுதிப்படுத்தப்பட்ட நிகழ்வுகள் அல்லது சலுகைகள் அல்ல.':'Sample previews only — not confirmed events or offers.'}</p>}
      <div className="promo-bottom-rule" aria-hidden="true"/>
      {detail&&<dialog ref={detailRef} className="promo-detail" aria-labelledby="promo-detail-title" data-lenis-prevent onCancel={e=>{e.preventDefault();setDetailId(null)}} onClick={e=>{if(e.target===e.currentTarget)setDetailId(null)}} onKeyDown={e=>{if(e.key==='ArrowLeft')navigateDetail(-1);if(e.key==='ArrowRight')navigateDetail(1)}}>
        <div className="promo-detail-inner">
          <header><span>{label(detail)}{detail.sample?(ta?' · மாதிரி':' · Sample preview'):''}</span><button type="button" onClick={()=>setDetailId(null)} aria-label={ta?'மூடு':'Close banner details'} autoFocus><X size={21}/></button></header>
          <img src={detail.image} alt={L(detail.title)} referrerPolicy="no-referrer"/>
          <div className="promo-detail-copy"><div><h3 id="promo-detail-title">{L(detail.title)}</h3><p>{L(detail.description)}</p>{(detail.startsOn||detail.endsOn)&&<p className="promo-detail-dates">{detail.startsOn||'—'} – {detail.endsOn||'—'}</p>}</div><div className="promo-controls"><button type="button" aria-label={ta?'முந்தையது':'Previous details'} onClick={()=>navigateDetail(-1)}><ArrowLeft size={19}/></button><button type="button" aria-label={ta?'அடுத்தது':'Next details'} onClick={()=>navigateDetail(1)}><ArrowRight size={19}/></button></div></div>
        </div>
      </dialog>}
    </section>
  )
}
