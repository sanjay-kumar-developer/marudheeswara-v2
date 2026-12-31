import { useEffect, useState } from 'react'
import { CalendarDays, Phone } from 'lucide-react'
import { useLang } from '../i18n/hooks'
import { useSiteData } from '../hooks/useSiteData'
import { site } from '../data/site'
import { WhatsAppGlyph } from './Glyphs'
import { whatsappLink, whatsappDefaultMessage, telLinkOf, configuredWhatsappNumber } from '../lib/whatsapp'
import { scrollToTarget } from '../lib/scroll'

export default function StickyBar(){
  const {t}=useLang()
  const {apiOnline,config}=useSiteData()
  const wa=configuredWhatsappNumber(config?.contact?.whatsapp || site.whatsappNumber)
  const call=telLinkOf(config?.contact?.phone || (apiOnline?'':site.whatsappNumber))
  const [visible,setVisible]=useState(false)
  useEffect(()=>{
    let frame=0
    const update=()=>{if(frame)return;frame=requestAnimationFrame(()=>{setVisible(window.scrollY>(document.querySelector('#soil')?.offsetTop??window.innerHeight)-120);frame=0})}
    window.addEventListener('scroll',update,{passive:true})
    update()
    return()=>{window.removeEventListener('scroll',update);if(frame)cancelAnimationFrame(frame)}
  },[])
  return <div className={'venue-mobile-actions fixed bottom-0 left-0 z-[55] w-full lg:hidden transition-[transform,opacity] duration-400 '+(visible?'translate-y-0 opacity-100':'pointer-events-none translate-y-full opacity-0')} style={{paddingBottom:'env(safe-area-inset-bottom)'}} {...(!visible?{inert:true}:{})}>
    <div className="flex gap-2 px-4 py-2.5">
      <a href="#reserve" onClick={e=>{e.preventDefault();scrollToTarget('#reserve')}} className="btn-base btn-primary flex-1 min-h-12"><CalendarDays size={17}/>{t.nav.reserve}</a>
      {wa&&<a href={whatsappLink(whatsappDefaultMessage(t),wa)} target="_blank" rel="noopener noreferrer" className="venue-mobile-contact" aria-label={t.common.whatsapp}><WhatsAppGlyph size={19}/></a>}
      {call&&<a href={call} className="venue-mobile-contact" aria-label={t.beyond.visit.call}><Phone size={18}/></a>}
    </div>
  </div>
}
