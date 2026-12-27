import express from 'express'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { apiError, zodDetails } from '../errors.js'
import { istTodayStr, isValidDateStr } from '../ist.js'
import { withImmediateTransaction } from '../db.js'

// Do not SELECT the BLOB in list responses. A banner image has its own URL.
const columns = 'id,title_en,title_ta,description_en,description_ta,category,kind,image_path,image_revision,starts_on,ends_on,active,sort,sample'
const visible = "active=1 AND (starts_on='' OR starts_on<=?) AND (ends_on='' OR ends_on>=?)"
const imagePathSchema = z.string().trim().max(1000).refine(p => {
  if (!p) return true
  if (/^\/images\/[a-zA-Z0-9._/-]+$/.test(p) && !p.includes('..')) return true
  try { const url = new URL(p); return url.protocol === 'https:' && !url.username && !url.password }
  catch { return false }
}, 'Use a local /images/ path or HTTPS image URL')
const date = z.string().refine(s => s === '' || isValidDateStr(s), 'Enter a valid calendar date').default('')
const schema = z.object({
  title_en: z.string().trim().min(1).max(100),
  title_ta: z.string().trim().max(100).default(''),
  description_en: z.string().trim().max(260).default(''),
  description_ta: z.string().trim().max(260).default(''),
  category: z.enum(['event','offer','highlight','dish','occasion']),
  starts_on: date, ends_on: date,
  active: z.boolean().default(false),
  sort: z.number().int().min(0).max(9999).default(0),
  sample: z.boolean().default(false),
  imagePath: imagePathSchema.optional(),
  imageUpload: z.string().max(1_400_000).optional(),
}).refine(p => !p.starts_on || !p.ends_on || p.starts_on <= p.ends_on, { message:'End date must not precede start date', path:['ends_on'] })

function decodeImage(input) {
  if (!input) return null
  const m = /^data:image\/(webp|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(input)
  if (!m) throw new Error('Upload a WebP or JPEG image.')
  const bytes = Buffer.from(m[2], 'base64')
  if (bytes.length < 16 || bytes.length > 1_000_000 || bytes.toString('base64') !== m[2]) throw new Error('Invalid image or image exceeds 1 MB.')
  const webp = m[1] === 'webp' && bytes.toString('ascii',0,4) === 'RIFF' && bytes.toString('ascii',8,12) === 'WEBP' && bytes.readUInt32LE(4)+8 === bytes.length && ['VP8 ','VP8L','VP8X'].includes(bytes.toString('ascii',12,16))
  const jpeg = m[1] === 'jpeg' && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff && bytes[bytes.length-2] === 0xff && bytes[bytes.length-1] === 0xd9
  if (!webp && !jpeg) throw new Error('The file does not match its image format.')
  return { bytes, mime: 'image/' + m[1] }
}

function rowToApi(row, admin = false) {
  return {
    id: row.id, title: { en:row.title_en, ta:row.title_ta },
    description: {en:row.description_en, ta:row.description_ta},
    category:row.kind||row.category, startsOn:row.starts_on, endsOn:row.ends_on,
    sort:row.sort, active:row.active === 1, sample:row.sample === 1,
    image: row.image_revision ? '/api/' + (admin ? 'admin' : 'public') + '/promotions/' + row.id + '/image?v=' + row.image_revision : row.image_path,
    ...(admin ? { imagePath: row.image_path, uploaded: Boolean(row.image_revision) } : {}),
  }
}
const sendImage = (res,row) => {
  if (!row?.image_blob) return apiError(res,404,'NOT_FOUND','Image not found')
  res.set('Cache-Control','private, no-store')
  res.set('Content-Type',row.image_mime)
  res.set('X-Content-Type-Options','nosniff')
  return res.send(Buffer.from(row.image_blob))
}
export function mountPublicPromotions(router,db) {
  router.get('/promotions', (_req,res) => {
    const t = istTodayStr()
    res.set('Cache-Control','no-store')
    return res.json(db.prepare('SELECT '+columns+' FROM promotions WHERE '+visible+' ORDER BY sort,id').all(t,t).map(r=>rowToApi(r)))
  })
  router.get('/promotions/:id/image', (req,res) => {
    const t=istTodayStr()
    return sendImage(res,db.prepare('SELECT image_blob,image_mime FROM promotions WHERE id=? AND '+visible).get(req.params.id,t,t))
  })
}
export function mountAdminPromotions(router,db) {
  const parseUpload = express.json({ limit:'1500kb' })
  const get = id => db.prepare('SELECT '+columns+' FROM promotions WHERE id=?').get(id)
  router.get('/promotions', (_req,res) => res.json(db.prepare('SELECT '+columns+' FROM promotions ORDER BY sort,id').all().map(r=>rowToApi(r,true))))
  router.get('/promotions/:id/image',(req,res)=>sendImage(res,db.prepare('SELECT image_blob,image_mime FROM promotions WHERE id=?').get(req.params.id)))

  function save(req,res,existing) {
    const parsed = schema.safeParse(req.body)
    if (!parsed.success) return apiError(res,400,'VALIDATION_ERROR','Invalid banner details',zodDetails(parsed.error))
    const p = parsed.data
    let upload
    try { upload = decodeImage(p.imageUpload) } catch(e) { return apiError(res,400,'VALIDATION_ERROR',e.message) }
    if (upload && p.imagePath) return apiError(res,400,'VALIDATION_ERROR','Choose an upload or an image URL, not both.')
    if (!upload && !p.imagePath && !existing?.image_revision && !existing?.image_path) return apiError(res,400,'VALIDATION_ERROR','An image is required.')
    const kind=['dish','occasion'].includes(p.category)?p.category:''
    const baseCategory=kind==='dish'?'highlight':kind==='occasion'?'event':p.category
    const values=[p.title_en,p.title_ta,p.description_en,p.description_ta,baseCategory,kind,p.starts_on,p.ends_on,p.active?1:0,p.sort,p.sample?1:0]
    let id
    if (!existing) {
      id=withImmediateTransaction(db,()=>{
        if(db.prepare('SELECT COUNT(*) AS c FROM promotions').get().c >= 40) return null
        return db.prepare(`INSERT INTO promotions (title_en,title_ta,description_en,description_ta,category,kind,starts_on,ends_on,active,sort,sample,image_path,image_blob,image_mime,image_revision)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(...values,p.imagePath||'',upload?.bytes??null,upload?.mime??'',upload?randomUUID():'').lastInsertRowid
      })
      if(!id) return apiError(res,409,'CONFLICT','Maximum 40 banners. Remove an old banner first.')
    } else {
      id=existing.id
      withImmediateTransaction(db,()=>{
        db.prepare(`UPDATE promotions SET title_en=?,title_ta=?,description_en=?,description_ta=?,category=?,kind=?,starts_on=?,ends_on=?,active=?,sort=?,sample=? WHERE id=?`).run(...values,id)
        if(upload || p.imagePath) db.prepare('UPDATE promotions SET image_path=?,image_blob=?,image_mime=?,image_revision=? WHERE id=?').run(p.imagePath||'',upload?.bytes??null,upload?.mime??'',upload?randomUUID():'',id)
      })
    }
    return res.status(existing?200:201).json(rowToApi(get(id),true))
  }
  router.post('/promotions',parseUpload,(req,res)=>save(req,res,null))
  router.put('/promotions/:id',parseUpload,(req,res)=>{
    const existing=get(req.params.id)
    if(!existing) return apiError(res,404,'NOT_FOUND','Banner not found.')
    return save(req,res,existing)
  })
  router.patch('/promotions/:id',(req,res)=>{
    const parsed=z.object({active:z.boolean().optional(),sort:z.number().int().min(0).max(9999).optional()}).safeParse(req.body)
    if(!parsed.success || !Object.keys(parsed.data).length) return apiError(res,400,'VALIDATION_ERROR','Invalid banner update.')
    const row=get(req.params.id)
    if(!row) return apiError(res,404,'NOT_FOUND','Banner not found.')
    db.prepare('UPDATE promotions SET active=?,sort=? WHERE id=?').run(parsed.data.active===undefined?row.active:parsed.data.active?1:0,parsed.data.sort??row.sort,row.id)
    return res.json(rowToApi(get(row.id),true))
  })
  router.delete('/promotions/:id',(req,res)=>{
    if(!db.prepare('DELETE FROM promotions WHERE id=?').run(req.params.id).changes) return apiError(res,404,'NOT_FOUND','Banner not found.')
    return res.json({ok:true})
  })
}
