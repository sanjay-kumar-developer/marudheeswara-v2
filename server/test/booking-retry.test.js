import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { startTestServer, loginAdmin, jsonInit, nextOpenSlot, reservationBody } from './helpers.js'

test('booking request IDs recover lost responses and prevent double booking',async t=>{
  const s=await startTestServer();t.after(()=>s.close())
  const slot=nextOpenSlot(s.db)
  const url=s.baseUrl+'/api/public/reservations'
  const body=reservationBody(slot,{requestId:randomUUID(),guests:2})
  const post=payload=>fetch(url,jsonInit('POST',payload))
  const both=await Promise.all([post(body),post(body)])
  assert.deepEqual(both.map(r=>r.status).sort(),[200,201])
  const [a,b]=await Promise.all(both.map(r=>r.json()))
  assert.equal(a.ref,b.ref);assert.equal(a.status,'pending')
  assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM reservations WHERE ref=?').get(a.ref).n,1)
  assert.equal(s.db.prepare('SELECT COUNT(*) AS n FROM reservation_requests WHERE request_id=?').get(body.requestId).n,1)
  assert.equal((await post({...body,guests:3})).status,409)
  const {cookie}=await loginAdmin(s.baseUrl)
  const result=await fetch(s.baseUrl+'/api/admin/reservations?date='+slot.date,{headers:{cookie}})
  assert.equal(result.status,200)
  assert.ok(JSON.stringify(await result.json()).includes(a.ref))
  s.db.prepare("UPDATE reservations SET status='confirmed' WHERE ref=?").run(a.ref)
  const replay=await post(body);assert.equal(replay.status,200);assert.equal((await replay.json()).status,'confirmed')
  assert.equal((await post({...body,requestId:'bad-key'})).status,400)
})
