import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { startTestServer, loginAdmin, jsonInit } from './helpers.js'
import { seedDatabase } from '../seed.js'
import { addDays, istTodayStr } from '../src/ist.js'

test('promotions CRUD: authenticated upload, publish, scheduled dates, edit, order and deletion', async t=>{
  const server=await startTestServer()
  t.after(()=>server.close())
  const base=server.baseUrl
  const admin=base+'/api/admin/promotions'
  const publicUrl=base+'/api/public/promotions'
  const getPublic=async()=>await (await fetch(publicUrl)).json()
  const bytes=readFileSync(new URL('../../public/images/thali-800.webp',import.meta.url))
  const upload='data:image/webp;base64,'+bytes.toString('base64')
  const fields={title_en:'Test offer',title_ta:'சலுகை',description_en:'An example',category:'offer',sort:0,active:false,imageUpload:upload}

  assert.equal((await fetch(admin)).status,401)
  assert.equal((await fetch(admin,jsonInit('POST',fields))).status,401)
  const {cookie}=await loginAdmin(base)
  const headers={cookie}
  const write=(url,method,body)=>fetch(url,jsonInit(method,body,headers))
  const initial=await getPublic()
  assert.equal(initial.length,6)
  assert.ok(initial.every(p=>p.sample))
  let r=await write(admin,'POST',fields)
  assert.equal(r.status,201)
  const added=await r.json()
  const id=added.id
  assert.equal(added.uploaded,true)
  assert.ok(added.image.includes('/api/admin/'))
  assert.equal((await fetch(base+added.image)).status,401)
  r=await fetch(base+added.image,{headers})
  assert.equal(r.headers.get('content-type'),'image/webp')
  assert.deepEqual(Buffer.from(await r.arrayBuffer()),bytes)
  assert.equal((await getPublic()).some(p=>p.id===id),false)
  assert.equal((await fetch(publicUrl+'/'+id+'/image')).status,404)
  assert.equal((await write(admin+'/'+id,'PATCH',{active:true})).status,200)
  let live=(await getPublic()).find(p=>p.id===id)
  assert.equal(live.title.ta,'சலுகை')
  assert.equal(live.sample,false)
  assert.equal(live.uploaded,undefined)
  r=await fetch(base+live.image)
  assert.equal(r.status,200)
  assert.deepEqual(Buffer.from(await r.arrayBuffer()),bytes)
  assert.equal((await write(admin+'/'+id,'PUT',{...fields,active:true,imageUpload:undefined,title_en:'Edited event',category:'event',starts_on:addDays(istTodayStr(),1)})).status,200)
  assert.ok(!(await getPublic()).some(p=>p.id===id))
  assert.equal((await fetch(publicUrl+'/'+id+'/image')).status,404)
  assert.equal((await write(admin+'/'+id,'PUT',{...fields,active:true,imageUpload:undefined,title_en:'Edited event',category:'event',ends_on:istTodayStr(),sort:0})).status,200)
  assert.equal((await getPublic()).find(p=>p.id===id).title.en,'Edited event')
  assert.equal((await write(admin+'/'+id,'PUT',{...fields,active:true,imageUpload:undefined,imagePath:'/images/dosa-800.webp',sort:99})).status,200)
  assert.equal((await getPublic()).at(-1).id,id)
  assert.equal((await fetch(publicUrl+'/'+id+'/image')).status,404)
  assert.equal((await fetch(admin+'/'+id,{method:'DELETE',headers})).status,200)
  assert.ok(!(await getPublic()).some(p=>p.id===id))
})

test('reject malformed/oversized uploads, invalid URL and contradictory dates; seed never resurrects deleted banners',async t=>{
  const server=await startTestServer()
  t.after(()=>server.close())
  const base=server.baseUrl, url=base+'/api/admin/promotions'
  const {cookie}=await loginAdmin(base)
  const post=body=>fetch(url,jsonInit('POST',body,{cookie}))
  const fields={title_en:'Notice',category:'highlight'}
  for(const body of [
    fields,
    {...fields,imagePath:'javascript:alert(1)'},
    {...fields,imagePath:'/images/../../bad'},
    {...fields,imageUpload:'data:image/webp;base64,'+Buffer.from('<svg onload=alert(1)>').toString('base64')},
    {...fields,imageUpload:'data:image/svg+xml;base64,PHN2Zz4='},
    {...fields,imageUpload:'data:image/webp;base64,'+'A'.repeat(1_600_000)},
    {...fields,imagePath:'/images/dosa-800.webp',starts_on:'2027-01-03',ends_on:'2027-01-02'},
  ]) assert.equal((await post(body)).status,400)
  for(const p of await (await fetch(url,{headers:{cookie}})).json()) assert.equal((await fetch(url+'/'+p.id,{method:'DELETE',headers:{cookie}})).status,200)
  seedDatabase(server.db)
  assert.deepEqual(await (await fetch(base+'/api/public/promotions')).json(),[])
})

test('new marquee categories are persisted and visible, without breaking legacy rows',async t=>{
  const s=await startTestServer();t.after(()=>s.close())
  const {cookie}=await loginAdmin(s.baseUrl)
  for(const category of ['dish','occasion']){
    const r=await fetch(s.baseUrl+'/api/admin/promotions',jsonInit('POST',{title_en:'Test '+category,category,active:true,imagePath:'/images/dosa-800.webp'},{cookie}))
    assert.equal(r.status,201)
    assert.equal((await r.json()).category,category)
  }
  const rows=await (await fetch(s.baseUrl+'/api/public/promotions')).json()
  assert.ok(rows.some(r=>r.title.en==='Test dish'&&r.category==='dish'))
  assert.ok(rows.some(r=>r.title.en==='Test occasion'&&r.category==='occasion'))
})
