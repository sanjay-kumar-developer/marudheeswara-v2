import { useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, Star, MessageSquarePlus, ChevronLeft, ChevronRight } from 'lucide-react'
import { googleReviewSnapshot } from '../data/reviews'
import { useSiteData } from '../hooks/useSiteData'
import { useLang } from '../i18n/hooks'
import { apiPost } from '../lib/api'
import Reveal from '../components/Reveal'

function Stars({rating}) {
  return <span className="guest-stars" role="img" aria-label={rating+' / 5'}>{Array.from({length:5},(_,i)=><span key={i} className="guest-star"><Star size={17}/><span style={{width:Math.min(1,Math.max(0,rating-i))*100+'%'}}><Star size={17} fill="currentColor"/></span></span>)}</span>
}

export default function Reviews() {
  const { reviews, apiOnline }=useSiteData()
  const {lang}=useLang()
  const ta=lang==='ta'
  const rail=useRef(null)
  const [selected,setSelected]=useState(0)
  const [all,setAll]=useState(false)
  const picks=reviews.filter(r=>r.rating>=4).sort((a,b)=>b.rating-a.rating).slice(0,5)
  const pick=picks.length?picks[selected%picks.length]:null
  const [formOpen,setFormOpen]=useState(false)
  const [name,setName]=useState('')
  const [rating,setRating]=useState(0)
  const [review,setReview]=useState('')
  const [honeypot,setHoneypot]=useState('')
  const [status,setStatus]=useState('')
  const [busy,setBusy]=useState(false)
  const move=n=>rail.current?.scrollBy({left:n*((rail.current.querySelector('article')?.offsetWidth??300)+16),behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  const submit=async e=>{
    e.preventDefault()
    if(busy)return
    if(!name.trim()||!rating||review.trim().length<10){setStatus('invalid');return}
    setBusy(true);setStatus('')
    const result=await apiPost('/api/public/reviews',{author:name.trim(),rating,text_en:review.trim(),text_ta:ta?review.trim():'',honeypot})
    setBusy(false)
    if(result?.ok&&result.data?.status==='pending'){setStatus('saved');setName('');setRating(0);setReview('')}
    else setStatus('failed')
  }
  const snapshot=googleReviewSnapshot
  const sourceLabel=r=>r.source==='district'?'District':r.source==='website'?(ta?'இணைய விருந்தினர்':'Website guest'):r.source==='external'?(ta?'வெளிப்புற மதிப்புரை':'External review'):(ta?'விருந்தினர் கருத்து':'Guest feedback')
  return <section id="reviews" className="guest-reviews" aria-labelledby="guest-reviews-title">
    <div className="cinema-wrap">
      <Reveal className="review-stage">
        <h2 id="guest-reviews-title">{ta?'விருந்தினர் நினைவுகள்':'From our guests'}</h2>
        {pick&&<>
          <Stars rating={pick.rating}/>
          <blockquote aria-live="polite" key={pick.id} className="page-turn">{pick.text[lang]||pick.text.en}</blockquote>
          <cite>{pick.author} · {pick.sourceUrl?<a href={pick.sourceUrl} target="_blank" rel="noreferrer">{sourceLabel(pick)}</a>:sourceLabel(pick)}{pick.isSummary&&(ta?' · சுருக்கம்':' · Review summary')}</cite>
          {picks.length>1&&<div className="dish-pager">
            <button className="arch-control" aria-label={ta?'முந்தைய கருத்து':'Previous highlight'} onClick={()=>setSelected((selected+picks.length-1)%picks.length)}><ChevronLeft/></button>
            <div>{picks.map((r,i)=><button key={r.id} aria-pressed={pick.id===r.id} aria-label={r.author} onClick={()=>setSelected(i)}/>)}</div>
            <button className="arch-control" aria-label={ta?'அடுத்த கருத்து':'Next highlight'} onClick={()=>setSelected((selected+1)%picks.length)}><ChevronRight/></button>
          </div>}
        </>}
        {picks.length>0&&<button className="review-more" aria-expanded={all} onClick={()=>setAll(!all)}>{all?(ta?'மறை':'Hide reviews'):(ta?'அனைத்துக் கருத்துகள்':'See all reviews')}</button>}
      </Reveal>
      {(all||!pick)&&<>
      <div className="guest-rail-header"><p>{ta?'தேர்ந்தெடுக்கப்பட்ட விருந்தினர் கருத்துகள்':'All published feedback'}</p><div className="guest-controls"><button onClick={()=>move(-1)} aria-label={ta?'முந்தைய மதிப்புரை':'Previous review'} disabled={!reviews.length}><ArrowLeft size={19}/></button><button onClick={()=>move(1)} aria-label={ta?'அடுத்த மதிப்புரை':'Next review'} disabled={!reviews.length}><ArrowRight size={19}/></button></div></div>
      <div className="guest-rail" ref={rail} data-lenis-prevent tabIndex={0} aria-label={ta?'விருந்தினர் மதிப்புரைகள்':'Guest reviews'}>
        {reviews.map(r=><article key={r.id} className="guest-review-card">
          <Stars rating={r.rating}/>
          <p className="guest-review-text">{r.text[lang] || r.text.en}</p>
          <div className="guest-review-person"><span className="guest-avatar" aria-hidden="true">{Array.from(r.author.trim())[0]?.toUpperCase()||'G'}</span><div><h3>{r.author}</h3><p>{r.sourceUrl?<a href={r.sourceUrl} target="_blank" rel="noopener noreferrer">{sourceLabel(r)} <ArrowUpRight size={12}/></a>:sourceLabel(r)}{r.isSummary&&(ta?' · சுருக்கம்':' · Review summary')}</p></div><span className="guest-rating">{r.rating}/5</span></div>
        </article>)}
        {!reviews.length&&<p className="guest-rail-empty">{ta?'இன்னும் மதிப்புரைகள் வெளியிடப்படவில்லை.':'No guest reviews published yet.'}</p>}
      </div>
      </>}
      <div className="guest-review-action">
        <div><h3>{ta?'உங்கள் அனுபவம் எப்படி இருந்தது?':'How was your visit?'}</h3><p>{ta?'உங்கள் கருத்தை எங்களுடன் பகிருங்கள்.':'Share your experience with our team.'}</p></div>
        {apiOnline?<button className="guest-review-button" onClick={()=>{setFormOpen(v=>!v);setStatus('')}} aria-expanded={formOpen}><MessageSquarePlus size={19}/>{ta?'மதிப்புரை எழுதுங்கள்':'Leave a review'}</button>:<a className="guest-review-button" href={snapshot.url} target="_blank" rel="noopener noreferrer"><Star size={18}/>{ta?'Google-இல் மதிப்பிடுங்கள்':'View on Google'}<ArrowUpRight size={16}/></a>}
      </div>
      {formOpen&&apiOnline&&<form className="guest-review-form" onSubmit={submit}>
        <label>{ta?'பெயர்':'Display name'}<input required maxLength={60} value={name} onChange={e=>setName(e.target.value)} autoComplete="given-name"/></label>
        <fieldset><legend>{ta?'உங்கள் மதிப்பீடு':'Your rating'}</legend><div className="guest-pick-stars">{[1,2,3,4,5].map(n=><button type="button" key={n} onClick={()=>setRating(n)} aria-pressed={n===rating} aria-label={n+' / 5'}><Star size={29} fill={n<=rating?'currentColor':'none'}/></button>)}<span>{rating?rating+' / 5':''}</span></div></fieldset>
        <label>{ta?'உங்கள் அனுபவம்':'Your experience'}<textarea required minLength={10} maxLength={700} rows={4} value={review} onChange={e=>setReview(e.target.value)}/></label>
        <input className="sr-only" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" value={honeypot} onChange={e=>setHoneypot(e.target.value)}/>
        <p>{ta?'அனுமதிக்கப்பட்ட பின்னரே உங்கள் மதிப்புரை வெளியிடப்படும். தனிப்பட்ட தொடர்பு விவரங்களைச் சேர்க்க வேண்டாம்.':'Your review will be published only after moderation. Please do not include personal contact details.'}</p>
        {status&&<p role="status" className="guest-form-status">{status==='saved'?(ta?'நன்றி! உங்கள் கருத்து பரிசீலனைக்கு அனுப்பப்பட்டது.':'Thank you! Your review is awaiting staff approval.'):status==='invalid'?(ta?'பெயர், மதிப்பீடு மற்றும் குறைந்தது 10 எழுத்துகளை உள்ளிடுங்கள்.':'Enter a name, rating and at least 10 characters.'):(ta?'சமர்ப்பிக்க முடியவில்லை. சிறிது நேரம் கழித்து முயலுங்கள்.':'Could not submit your review. Please try again later.')}</p>}
        <button className="guest-review-button" disabled={busy||status==='saved'} type="submit">{busy?(ta?'அனுப்புகிறது…':'Submitting…'):(ta?'மதிப்புரையை அனுப்பு':'Submit review')}<ArrowUpRight size={16}/></button>
      </form>}
    </div>
  </section>
}
