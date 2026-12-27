import { z } from 'zod'
import { rateLimit } from 'express-rate-limit'
import { apiError, zodDetails } from '../errors.js'
import { withImmediateTransaction } from '../db.js'

const publicFields=z.object({
  author:z.string().trim().min(1).max(60),
  rating:z.number().int().min(1).max(5),
  text_en:z.string().trim().min(10).max(700),
  text_ta:z.string().trim().max(700).default(''),
})
const sourceUrl=z.string().trim().max(1000).refine(s=>{
  if(!s)return true
  try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password}catch{return false}
},'Use an HTTPS review source URL')
const adminSchema=publicFields.extend({
  source:z.enum(['district','website','direct','external']).default('direct'),
  source_url:sourceUrl.default(''),is_summary:z.boolean().default(false),
  published:z.boolean().default(false),sort:z.number().int().min(0).max(9999).default(0),
}).refine(r=>!['district','external'].includes(r.source)||Boolean(r.source_url),{message:'External reviews require their source link.',path:['source_url']})
const serialize=r=>({id:r.id,author:r.author,rating:r.rating,text:{en:r.text_en,ta:r.text_ta},source:r.source,sourceUrl:r.source_url,isSummary:r.is_summary===1,published:r.published===1,sort:r.sort,createdAt:r.created_at})
const MAX_REVIEWS=250
function create(db,v){
  return withImmediateTransaction(db,()=>{
    if(db.prepare('SELECT COUNT(*) AS c FROM guest_reviews').get().c>=MAX_REVIEWS)return null
    const now=new Date().toISOString()
    return db.prepare(`INSERT INTO guest_reviews
     (author,rating,text_en,text_ta,source,source_url,is_summary,published,sort,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(v.author,v.rating,v.text_en,v.text_ta,v.source,v.source_url,v.is_summary?1:0,v.published?1:0,v.sort,now,now).lastInsertRowid
  })
}
export function mountPublicReviews(router,db,useRateLimit){
  router.get('/reviews',(_req,res)=>{
    res.set('Cache-Control','no-store')
    return res.json(db.prepare('SELECT * FROM guest_reviews WHERE published=1 ORDER BY sort,id DESC').all().map(serialize))
  })
  if(useRateLimit)router.post('/reviews',rateLimit({windowMs:60*60*1000,limit:3,standardHeaders:true,legacyHeaders:false,handler:(_req,res)=>apiError(res,429,'RATE_LIMITED','Please try again later.')}))
  router.post('/reviews',(req,res)=>{
    if(String(req.body?.honeypot??'').trim())return apiError(res,400,'VALIDATION_ERROR','Invalid submission.')
    const parsed=publicFields.safeParse(req.body)
    if(!parsed.success)return apiError(res,400,'VALIDATION_ERROR','Please enter your name, rating and review.',zodDetails(parsed.error))
    const id=create(db,{...parsed.data,source:'website',source_url:'',is_summary:false,published:false,sort:0})
    if(!id)return apiError(res,503,'REVIEWS_FULL','Reviews are temporarily unavailable.')
    // Never let public input publish itself, impersonate an external source, or set sort.
    return res.status(201).json({ok:true,status:'pending'})
  })
}
export function mountAdminReviews(router,db){
  const get=id=>db.prepare('SELECT * FROM guest_reviews WHERE id=?').get(id)
  router.get('/reviews',(_req,res)=>res.json(db.prepare('SELECT * FROM guest_reviews ORDER BY published,sort,id DESC').all().map(serialize)))
  router.post('/reviews',(req,res)=>{
    const parsed=adminSchema.safeParse(req.body)
    if(!parsed.success)return apiError(res,400,'VALIDATION_ERROR','Invalid review details.',zodDetails(parsed.error))
    if(parsed.data.source==='website')return apiError(res,400,'VALIDATION_ERROR','Website reviews must come from the guest submission form.')
    const id=create(db,parsed.data)
    if(!id)return apiError(res,409,'CONFLICT','Maximum 250 reviews. Remove an old one first.')
    return res.status(201).json(serialize(get(id)))
  })
  router.put('/reviews/:id',(req,res)=>{
    const row=get(req.params.id)
    if(!row)return apiError(res,404,'NOT_FOUND','Review not found.')
    const parsed=adminSchema.safeParse(req.body)
    if(!parsed.success)return apiError(res,400,'VALIDATION_ERROR','Invalid review details.',zodDetails(parsed.error))
    const r=parsed.data
    // Provenance is preserved for existing records. Edited text must be disclosed.
    if(r.source_url!==row.source_url && row.source!=='direct')return apiError(res,400,'VALIDATION_ERROR','The original source link cannot be changed.')
    if(r.source!==row.source)return apiError(res,400,'VALIDATION_ERROR','The original review source cannot be changed.')
    if(row.source==='website' && (r.rating!==row.rating || r.author!==row.author))return apiError(res,400,'VALIDATION_ERROR','Do not change a guest-submitted rating or name.')
    if(['district','external'].includes(row.source) && (r.rating!==row.rating||r.author!==row.author))return apiError(res,400,'VALIDATION_ERROR','An external review must keep its original reviewer and rating.')
    const summary=r.is_summary||row.is_summary===1||r.text_en!==row.text_en||r.text_ta!==row.text_ta
    db.prepare('UPDATE guest_reviews SET author=?,rating=?,text_en=?,text_ta=?,source_url=?,is_summary=?,published=?,sort=?,updated_at=? WHERE id=?')
      .run(r.author,r.rating,r.text_en,r.text_ta,r.source_url,summary?1:0,r.published?1:0,r.sort,new Date().toISOString(),row.id)
    res.json(serialize(get(row.id)))
  })
  router.patch('/reviews/:id',(req,res)=>{
    const row=get(req.params.id)
    if(!row)return apiError(res,404,'NOT_FOUND','Review not found.')
    const parsed=z.object({published:z.boolean().optional(),sort:z.number().int().min(0).max(9999).optional()}).safeParse(req.body)
    if(!parsed.success||!Object.keys(parsed.data).length)return apiError(res,400,'VALIDATION_ERROR','Invalid review update.')
    db.prepare('UPDATE guest_reviews SET published=?,sort=?,updated_at=? WHERE id=?').run(parsed.data.published===undefined?row.published:parsed.data.published?1:0,parsed.data.sort??row.sort,new Date().toISOString(),row.id)
    res.json(serialize(get(row.id)))
  })
  router.delete('/reviews/:id',(req,res)=>{
    if(!db.prepare('DELETE FROM guest_reviews WHERE id=?').run(req.params.id).changes)return apiError(res,404,'NOT_FOUND','Review not found.')
    res.json({ok:true})
  })
}
