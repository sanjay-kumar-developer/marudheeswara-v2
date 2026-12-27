import { useState } from 'react'
import { Star, Plus, Pencil, Trash2, ExternalLink, MessageSquare } from 'lucide-react'
import { apiGet, apiPost, apiPut, apiPatch, apiDelete, issueLines } from './api'
import { useAsyncData, useAutoRefresh } from './hooks'
import { useToast } from './useToast'
import { ConfirmDialog, Drawer, EmptyState, ErrorState, SkeletonRows, Switch } from './ui'

const BASE='/api/admin/reviews'
const sourceLabel={district:'District',website:'Website submission',direct:'Direct guest feedback',external:'External review'}

function ReviewEditor({item,nextSort,onClose,onSaved}){
  const toast=useToast()
  const [f,setF]=useState(()=>({author:item?.author??'',rating:item?.rating??5,text_en:item?.text.en??'',text_ta:item?.text.ta??'',source:item?.source??'direct',source_url:item?.sourceUrl??'',is_summary:item?.isSummary??false,published:item?.published??false,sort:item?.sort??nextSort}))
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const locked=Boolean(item&&item.source!=='direct')
  const set=(k,v)=>setF(p=>({...p,[k]:v}))
  const save=async e=>{
    e.preventDefault();if(busy)return
    setBusy(true);setError('')
    try{
      const saved=item?await apiPut(BASE+'/'+item.id,{...f,sort:Number(f.sort)}):await apiPost(BASE,{...f,sort:Number(f.sort)})
      onSaved(saved);toast.success(item?'Review updated':'Review added',saved.published?'Visible on the public website.':'Saved for moderation.');onClose()
    }catch(err){setError(issueLines(err).join(' · ')||err.message)}
    finally{setBusy(false)}
  }
  return <Drawer open wide title={item?'Edit guest review':'Add guest review'} onClose={()=>{if(!busy)onClose()}} footer={<div className="flex justify-end gap-2"><button type="button" className="btn btn-outline" onClick={onClose} disabled={busy}>Cancel</button><button type="submit" form="review-editor" className="btn btn-primary" disabled={busy}>{busy?'Saving…':'Save review'}</button></div>}>
    <form id="review-editor" onSubmit={save} className="space-y-4">
      <label className="promo-field">Reviewer name<input className="input" required maxLength={60} value={f.author} readOnly={locked} onChange={e=>set('author',e.target.value)}/></label>
      <fieldset className="promo-field"><legend>Star rating</legend><div className="flex flex-wrap items-center gap-1">{[1,2,3,4,5].map(n=><button type="button" key={n} className="review-admin-star" aria-label={n+' stars'} aria-pressed={n===f.rating} disabled={locked} onClick={()=>set('rating',n)}><Star size={25} fill={n<=f.rating?'currentColor':'none'}/></button>)}<span className="ml-2 text-sm text-mute">{f.rating} / 5</span></div></fieldset>
      <label className="promo-field">Review source<select className="input" value={f.source} disabled={Boolean(item)} onChange={e=>set('source',e.target.value)}>{Object.entries(sourceLabel).filter(([k])=>item||k==='direct'||k==='external').map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
      {locked&&<p className="rounded-lg bg-turmeric/10 border border-brass/30 p-3 text-xs text-mute">The original reviewer, source and star rating are preserved. Text changes are labelled as a review summary.</p>}
      {['district','external'].includes(f.source)&&<label className="promo-field">Original review link (HTTPS)<input className="input" type="url" required maxLength={1000} readOnly={locked} value={f.source_url} onChange={e=>set('source_url',e.target.value)}/></label>}
      <label className="promo-field">Review text (English or original language)<textarea className="input" rows={5} required minLength={10} maxLength={700} value={f.text_en} onChange={e=>set('text_en',e.target.value)}/></label>
      <label className="promo-field">Tamil translation (optional)<textarea className="input" rows={4} maxLength={700} value={f.text_ta} onChange={e=>set('text_ta',e.target.value)}/></label>
      <label className="promo-field">Display order<input className="input" type="number" min="0" max="9999" required value={f.sort} onChange={e=>set('sort',e.target.value)}/></label>
      <div className="flex items-center justify-between gap-3 border-t border-sand pt-3"><div><strong className="text-sm">Summary / paraphrase</strong><p className="text-xs text-mute">Enable for summarized or edited feedback.</p></div><Switch checked={f.is_summary} disabled={Boolean(item?.isSummary)} onChange={v=>set('is_summary',v)} label="Mark as summary"/></div>
      <div className="flex items-center justify-between gap-3"><div><strong className="text-sm">Publish on website</strong><p className="text-xs text-mute">Only publish genuine feedback with permission where needed.</p></div><Switch checked={f.published} onChange={v=>set('published',v)} label="Publish review"/></div>
      {error&&<p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    </form>
  </Drawer>
}

export function ReviewsScreen(){
  const toast=useToast()
  const [tick]=useAutoRefresh(60000)
  const data=useAsyncData(()=>apiGet(BASE),[tick])
  const items=data.data??[]
  const [filter,setFilter]=useState('all')
  const [editor,setEditor]=useState(null)
  const [deleting,setDeleting]=useState(null)
  const [busy,setBusy]=useState(false)
  const visible=items.filter(r=>filter==='all'||r.published===(filter==='published'))
  const replace=r=>data.setData(prev=>[...(prev??[]).filter(x=>x.id!==r.id),r].sort((a,b)=>Number(a.published)-Number(b.published)||a.sort-b.sort||b.id-a.id))
  const publish=async(r,v)=>{
    setBusy(true)
    try{replace(await apiPatch(BASE+'/'+r.id,{published:v}));toast.success(v?'Review published':'Review hidden')}
    catch(e){toast.error('Could not update review',e.message)}
    finally{setBusy(false)}
  }
  const remove=async()=>{
    setBusy(true)
    try{await apiDelete(BASE+'/'+deleting.id);data.setData(prev=>(prev??[]).filter(r=>r.id!==deleting.id));setDeleting(null);toast.success('Review deleted')}
    catch(e){toast.error('Could not delete review',e.message)}
    finally{setBusy(false)}
  }
  return <section className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="font-display text-3xl font-semibold text-maroon">Guest reviews</h1><p className="mt-1 text-sm text-mute">Moderate new feedback, manage ratings and curate the website.</p></div>
      <button className="btn btn-primary" type="button" disabled={items.length>=250} onClick={()=>setEditor({})}><Plus size={16}/> Add review</button>
    </div>
    <div className="promo-admin-stats">{[['all','All reviews',items.length],['pending','Awaiting approval',items.filter(r=>!r.published).length],['published','Published',items.filter(r=>r.published).length]].map(([id,label,count])=><button type="button" key={id} aria-pressed={filter===id} onClick={()=>setFilter(id)} className="review-stat"><strong>{count}</strong><span>{label}</span></button>)}</div>
    <div className="flex justify-between gap-2 items-center flex-wrap"><p className="text-xs text-mute">Website submissions stay private until published. Keep original ratings accurate.</p><a className="btn btn-outline btn-sm" href="/#reviews" target="_blank" rel="noreferrer"><ExternalLink size={13}/> View website</a></div>
    {data.error?<ErrorState error={data.error} onRetry={data.reload}/>:data.loading&&!data.data?<SkeletonRows/>:!visible.length?<EmptyState icon={MessageSquare} title="No reviews here" hint="Add a genuine review or check another filter."/>:<div className="review-admin-grid">{visible.map(r=><article key={r.id} className="review-admin-card">
      <div className="flex justify-between items-start gap-3"><div><h2 className="font-display text-xl font-semibold text-ink break-words">{r.author}</h2><p className="mt-1 text-xs text-mute">{r.sourceUrl?<a className="underline" href={r.sourceUrl} target="_blank" rel="noreferrer">{sourceLabel[r.source]}</a>:sourceLabel[r.source]}{r.isSummary?' · Summary':''}</p></div><span className={'badge '+(r.published?'badge-confirmed':'badge-pending')}>{r.published?'Published':'Pending'}</span></div>
      <div className="flex gap-1 items-center text-[#986018]" role="img" aria-label={r.rating+' of 5 stars'}>{[1,2,3,4,5].map(n=><Star size={17} key={n} fill={n<=r.rating?'currentColor':'none'}/>)}<span className="ml-2 text-xs font-bold">{r.rating}/5</span></div>
      <p className="text-sm leading-relaxed text-ink whitespace-pre-wrap break-words">{r.text.en}</p>
      <div className="flex items-center justify-between gap-2 border-t border-sand/70 pt-3"><span className="text-xs font-semibold text-mute">Visible on site</span><Switch checked={r.published} disabled={busy} onChange={v=>publish(r,v)} label={'Publish '+r.author}/></div>
      <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-outline btn-sm" onClick={()=>setEditor({item:r})}><Pencil size={13}/> Edit</button><button type="button" className="btn btn-danger btn-sm" onClick={()=>setDeleting(r)} disabled={busy}><Trash2 size={13}/> Delete</button></div>
    </article>)}</div>}
    {editor&&<ReviewEditor key={editor.item?.id??'new'} item={editor.item} nextSort={Math.min(9999,Math.max(-1,...items.map(r=>r.sort))+1)} onClose={()=>setEditor(null)} onSaved={replace}/>}
    {deleting&&<ConfirmDialog open title="Delete review?" message={'This removes the review by '+deleting.author+' from the website and dashboard permanently.'} confirmLabel="Delete review" tone="danger" busy={busy} onConfirm={remove} onCancel={()=>setDeleting(null)}/>}
  </section>
}
