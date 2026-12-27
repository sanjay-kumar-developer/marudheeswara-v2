import { useState } from 'react'
import { ImagePlus, Images, Pencil, Plus, Trash2, CalendarDays, Upload, ExternalLink } from 'lucide-react'
import { apiDelete, apiGet, apiPatch, apiPost, apiPut, issueLines } from './api'
import { useAsyncData } from './hooks'
import { useToast } from './useToast'
import { ConfirmDialog, Drawer, EmptyState, ErrorState, SkeletonRows, Switch } from './ui'
import { istTodayStr } from './time'

const BASE='/api/admin/promotions'
const statusOf = p => !p.active ? 'Draft' : p.startsOn && p.startsOn > istTodayStr() ? 'Scheduled' : p.endsOn && p.endsOn < istTodayStr() ? 'Expired' : 'Live'

// Optimize uploads in the browser so staff can select phone photos without
// storing multi-megabyte originals. The server separately checks size/format.
async function preparePhoto(file) {
  if(!file || !['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('Choose a JPEG, PNG or WebP image.')
  if(file.size>15*1024*1024) throw new Error('Choose an image smaller than 15 MB.')
  const url=URL.createObjectURL(file)
  try {
    const img=new Image()
    img.src=url
    await img.decode()
    if(!img.naturalWidth||!img.naturalHeight) throw new Error('Could not decode this image.')
    const scale=Math.min(1,1400/Math.max(img.naturalWidth,img.naturalHeight))
    const canvas=document.createElement('canvas')
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale))
    const ctx=canvas.getContext('2d')
    ctx.drawImage(img,0,0,canvas.width,canvas.height)
    let data=canvas.toDataURL('image/webp',.86)
    if(!data.startsWith('data:image/webp;')) data=canvas.toDataURL('image/jpeg',.86)
    if(data.length>1_330_000) data=canvas.toDataURL(data.startsWith('data:image/webp;')?'image/webp':'image/jpeg',.68)
    if(data.length>1_330_000) throw new Error('Image is still too large. Try a smaller photo.')
    return data
  } finally { URL.revokeObjectURL(url) }
}

function BannerEditor({item,nextSort,onClose,onSaved}) {
  const toast=useToast()
  const [form,setForm]=useState(()=>({
    title_en:item?.title.en??'',title_ta:item?.title.ta??'',
    description_en:item?.description.en??'',description_ta:item?.description.ta??'',
    category:item?.category??'event',starts_on:item?.startsOn??'',ends_on:item?.endsOn??'',
    active:item?.active??false,sample:item?.sample??false,sort:String(item?.sort??nextSort),
    imagePath:item?.imagePath??'',imageUpload:'',
  }))
  const [processing,setProcessing]=useState(false)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const set=(field,value)=>setForm(f=>({...f,[field]:value}))
  const pick=async e=>{
    const file=e.target.files?.[0]
    if(!file)return
    setProcessing(true);setError('')
    try { const data=await preparePhoto(file);setForm(f=>({...f,imagePath:'',imageUpload:data})) }
    catch(err){setError(err.message)}
    finally{setProcessing(false);e.target.value=''}
  }
  const submit=async e=>{
    e.preventDefault();if(busy||processing)return
    if(!form.imageUpload&&!form.imagePath.trim()&&!item?.uploaded){setError('Choose an image or paste its URL.');return}
    setBusy(true);setError('')
    const body={...form,sort:Number(form.sort),imagePath:form.imagePath.trim()||undefined,imageUpload:form.imageUpload||undefined}
    try{
      const saved=item?await apiPut(BASE+'/'+item.id,body):await apiPost(BASE,body)
      toast.success(item?'Banner updated':'Banner added',saved.active?'Public visibility follows the selected dates.':'Saved as a draft.')
      onSaved(saved);onClose()
    }catch(err){setError(issueLines(err).join(' · ')||err.message);toast.error('Could not save banner',err.message)}
    finally{setBusy(false)}
  }
  const preview=form.imageUpload||form.imagePath||item?.image||''
  return <Drawer open wide title={item?'Edit banner':'Add event or offer'} onClose={()=>{if(!busy&&!processing)onClose()}} footer={<div className="flex justify-end gap-2">
    <button className="btn btn-outline" type="button" onClick={onClose} disabled={busy||processing}>Cancel</button>
    <button className="btn btn-primary" type="submit" form="banner-form" disabled={busy||processing}>{busy?'Saving…':processing?'Preparing image…':'Save banner'}</button>
  </div>}>
    <form id="banner-form" onSubmit={submit} className="space-y-4">
      <div className="promo-admin-preview">
        {preview?<img key={preview} src={preview} alt="Banner preview" referrerPolicy="no-referrer"/>:<div><Images size={28}/><span>Banner image preview</span></div>}
      </div>
      <label className="promo-upload">
        <Upload size={18}/><span><strong>{preview?'Replace image':'Upload an image'}</strong><small>JPG, PNG or WebP · up to 15 MB, optimized automatically</small></span>
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} disabled={processing||busy}/>
      </label>
      <label className="promo-field">Or use an HTTPS image URL / local image path
        <input className="input" placeholder="/images/thali-800.webp" value={form.imagePath} maxLength={1000} onChange={e=>setForm(f=>({...f,imagePath:e.target.value,imageUpload:''}))}/>
      </label>
      <label className="promo-field">Title (English)<input className="input" required maxLength={100} value={form.title_en} onChange={e=>set('title_en',e.target.value)}/></label>
      <label className="promo-field">Title (Tamil, optional)<input className="input" maxLength={100} value={form.title_ta} onChange={e=>set('title_ta',e.target.value)}/></label>
      <label className="promo-field">Description (English)<textarea className="input" rows={3} maxLength={260} value={form.description_en} onChange={e=>set('description_en',e.target.value)}/></label>
      <label className="promo-field">Description (Tamil, optional)<textarea className="input" rows={3} maxLength={260} value={form.description_ta} onChange={e=>set('description_ta',e.target.value)}/></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="promo-field">Category<select className="input" value={form.category} onChange={e=>set('category',e.target.value)}><option value="dish">Special dish</option><option value="event">Event</option><option value="occasion">Occasion</option><option value="offer">Food offer</option><option value="highlight">Highlight</option></select></label>
        <label className="promo-field">Display order<input className="input" type="number" min="0" max="9999" required value={form.sort} onChange={e=>set('sort',e.target.value)}/></label>
        <label className="promo-field">Start date (optional)<input className="input min-w-0" type="date" value={form.starts_on} onChange={e=>set('starts_on',e.target.value)}/></label>
        <label className="promo-field">End date (optional)<input className="input min-w-0" type="date" min={form.starts_on||undefined} value={form.ends_on} onChange={e=>set('ends_on',e.target.value)}/></label>
      </div>
      <p className="text-xs text-mute">Lower display order appears first. Dates follow IST. Leave dates blank for an ongoing banner.</p>
      <div className="flex items-center justify-between gap-2 border-t border-sand/70 pt-3"><div><strong className="text-sm">Publish on website</strong><p className="text-xs text-mute">Unpublished banners stay in this dashboard.</p></div><Switch checked={form.active} onChange={v=>set('active',v)} label="Publish banner"/></div>
      <div className="flex items-center justify-between gap-2"><div><strong className="text-sm">Sample preview</strong><p className="text-xs text-mute">Keep enabled for unconfirmed demo content.</p></div><Switch checked={form.sample} onChange={v=>set('sample',v)} label="Mark as a sample"/></div>
      {error&&<p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    </form>
  </Drawer>
}

export function PromotionsScreen(){
  const toast=useToast()
  const banners=useAsyncData(()=>apiGet(BASE),[])
  const items=banners.data??[]
  const [editor,setEditor]=useState(null)
  const [deleting,setDeleting]=useState(null)
  const [busy,setBusy]=useState(false)
  const replace=item=>banners.setData(prev=>[...(prev??[]).filter(p=>p.id!==item.id),item].sort((a,b)=>a.sort-b.sort||a.id-b.id))
  const flip=async(item,active)=>{
    setBusy(true)
    try{replace(await apiPatch(BASE+'/'+item.id,{active}));toast.success(active?'Banner enabled':'Banner unpublished')}
    catch(e){toast.error('Could not update',e.message)}
    finally{setBusy(false)}
  }
  const remove=async()=>{
    setBusy(true)
    try{await apiDelete(BASE+'/'+deleting.id);banners.setData(prev=>prev.filter(p=>p.id!==deleting.id));toast.success('Banner deleted');setDeleting(null)}
    catch(e){toast.error('Could not delete',e.message)}
    finally{setBusy(false)}
  }
  const nextSort=Math.min(9999,Math.max(-1,...items.map(p=>p.sort))+1)
  return <section className="space-y-5">
    <div className="flex flex-wrap justify-between items-end gap-3">
      <div><p className="text-xs font-bold uppercase tracking-[.18em] text-mute">Website content</p><h1 className="font-display text-3xl font-semibold text-maroon">Offers &amp; Events</h1><p className="mt-1 text-sm text-mute">Manage the moving image ribbon for specials, occasions, events and offers.</p></div>
      <button type="button" className="btn btn-primary" onClick={()=>setEditor({new:true})} disabled={items.length>=40}><Plus size={16}/> Add banner</button>
    </div>
    <div className="promo-admin-stats">
      <div><strong>{items.length}</strong><span>All banners</span></div>
      <div><strong>{items.filter(p=>statusOf(p)==='Live').length}</strong><span>Live now</span></div>
      <div><strong>{items.filter(p=>statusOf(p)==='Scheduled').length}</strong><span>Scheduled</span></div>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-xs text-mute">Upload, edit, schedule, hide or delete · maximum 40 banners.</p>
      <a className="btn btn-outline btn-sm" href="/#updates" target="_blank" rel="noreferrer"><ExternalLink size={13}/> View website</a>
    </div>
    {items.some(p=>p.sample)&&<p className="rounded-lg border border-brass/45 bg-turmeric/10 p-3 text-sm text-mute">Sample previews are labelled publicly. Replace or remove them before launch.</p>}
    {banners.error?<ErrorState error={banners.error} onRetry={banners.reload}/>:banners.loading?<SkeletonRows/>:!items.length?<EmptyState icon={ImagePlus} title="No banners yet" hint="Add an image for your first offer, event or announcement."/>:<div className="promo-admin-grid">
      {items.map(item=><article key={item.id} className="promo-admin-card">
        <div className="promo-admin-photo"><img src={item.image} alt="" loading="lazy" referrerPolicy="no-referrer"/><span>{statusOf(item)}</span></div>
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-2"><p className="text-[11px] font-bold uppercase tracking-wider text-mute">{item.category} · Order {item.sort}</p>{item.sample&&<span className="badge badge-pending">Sample</span>}</div>
          <div><h2 className="font-display font-semibold text-xl text-ink break-words">{item.title.en}</h2><p className="mt-1 text-xs text-mute break-words">{item.description.en}</p></div>
          {(item.startsOn||item.endsOn)&&<p className="flex gap-2 items-center text-xs text-mute"><CalendarDays size={14}/>{item.startsOn||'Anytime'} – {item.endsOn||'Ongoing'}</p>}
          <div className="flex items-center justify-between gap-2 border-t border-sand/60 pt-3"><span className="text-xs font-bold text-mute">Published</span><Switch checked={item.active} disabled={busy} onChange={v=>flip(item,v)} label={'Publish '+item.title.en}/></div>
          <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-outline btn-sm" onClick={()=>setEditor({item})}><Pencil size={13}/> Edit</button><button type="button" className="btn btn-danger btn-sm" onClick={()=>setDeleting(item)} disabled={busy}><Trash2 size={13}/> Delete</button></div>
        </div>
      </article>)}
    </div>}
    {editor&&<BannerEditor key={editor.item?.id??'new'} item={editor.item} nextSort={nextSort} onClose={()=>setEditor(null)} onSaved={replace}/>}
    {deleting&&<ConfirmDialog open title="Delete banner?" message={'“'+deleting.title.en+'” and its uploaded image will be permanently removed from the website.'} confirmLabel="Delete banner" tone="danger" busy={busy} onConfirm={remove} onCancel={()=>setDeleting(null)}/>}
  </section>
}
