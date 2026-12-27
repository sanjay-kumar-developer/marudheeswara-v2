import { test } from 'node:test'
import assert from 'node:assert/strict'
import { startTestServer, loginAdmin, jsonInit } from './helpers.js'
import { seedDatabase } from '../seed.js'

test('reviews: authentic seed, private submission, protected moderation and no resurrection', async t=>{
  const s=await startTestServer();t.after(()=>s.close())
  const pub=s.baseUrl+'/api/public/reviews',admin=s.baseUrl+'/api/admin/reviews'
  const read=async url=>(await fetch(url)).json()
  const initial=await read(pub)
  assert.equal(initial.length,4)
  assert.ok(initial.every(r=>r.source==='district'&&r.isSummary&&r.published))
  assert.ok(initial.some(r=>r.rating===1))
  assert.equal((await fetch(admin)).status,401)
  const body={author:'Test visitor',rating:4,text_en:'Test review for moderation purposes.',text_ta:'',published:true,source:'external',sort:50}
  assert.equal((await fetch(pub,jsonInit('POST',{...body,rating:6}))).status,400)
  assert.equal((await fetch(pub,jsonInit('POST',{...body,honeypot:'robot'}))).status,400)
  const submitted=await fetch(pub,jsonInit('POST',body))
  assert.equal(submitted.status,201)
  assert.deepEqual(await submitted.json(),{ok:true,status:'pending'})
  assert.equal((await read(pub)).some(r=>r.author===body.author),false)
  const {cookie}=await loginAdmin(s.baseUrl);const headers={cookie}
  const list=async()=>(await fetch(admin,{headers})).json()
  const write=(path,method,payload)=>fetch(admin+path,jsonInit(method,payload,headers))
  const pending=(await list()).find(r=>r.author===body.author)
  assert.equal(pending.source,'website');assert.equal(pending.published,false);assert.equal(pending.sort,0)
  assert.equal((await write('/'+pending.id,'PATCH',{published:true})).status,200)
  assert.ok((await read(pub)).some(r=>r.id===pending.id))
  const edit={author:pending.author,rating:pending.rating,text_en:'Edited text of the actual review.',source:'website',published:true}
  assert.equal((await write('/'+pending.id,'PUT',{...edit,rating:5})).status,400)
  assert.equal((await write('/'+pending.id,'PUT',{...edit,source:'direct'})).status,400)
  let r=await write('/'+pending.id,'PUT',edit)
  assert.equal(r.status,200);assert.equal((await r.json()).isSummary,true)
  assert.equal((await write('','POST',{...body,source:'external',source_url:'javascript:alert(1)'})).status,400)
  r=await write('','POST',{...body,author:'Staff collected',source:'direct',published:true})
  assert.equal(r.status,201);const direct=await r.json()
  assert.equal(direct.rating,4)
  r=await write('/'+direct.id,'PUT',{...body,author:'Staff collected',source:'direct',rating:3,published:true})
  assert.equal(r.status,200);assert.equal((await r.json()).rating,3)
  assert.equal((await write('/'+pending.id,'PATCH',{published:false})).status,200)
  assert.equal((await read(pub)).some(r=>r.id===pending.id),false)
  for(const row of await list())assert.equal((await fetch(admin+'/'+row.id,{method:'DELETE',headers})).status,200)
  seedDatabase(s.db)
  assert.deepEqual(await read(pub),[])
})
