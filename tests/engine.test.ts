import test from 'node:test'
import assert from 'node:assert/strict'
import {solve,verify,normalize,certificate,checkCertificate} from '../engine/index.ts'
import {base,at,fixture} from '../benchmarks/scenarios.ts'

test('exact budget, handoff and deadline boundaries, tie order',()=>{
  const offers=fixture()
  const twin={...offers[0],offerId:'aaa'}
  const result=solve(base,[...offers,twin])
  assert.equal(result.status,'VERIFIED')
  assert.equal(result.selected[0].offerId,'aaa')
  assert.equal(result.cost,8000)
  assert.equal(result.finish,base.deadline)
  assert.ok(verify(base,offers,offers).ok)
})

for(const [id,req,index,change] of [
  ['budget',{budget:7999},0,{}],
  ['deadline',{deadline:at(839)},0,{}],
  ['coverage',{},1,{start:at(601)}],
  ['transfer',{buffer:16},0,{}],
  ['qualification',{},1,{qualification:'L1'}],
  ['format',{},2,{format:'STL'}]
] as const)test(id,()=>{
  const offers=fixture()
  Object.assign(offers[index],change)
  const requirements={...base,...req}
  const plan=solve(requirements,offers)
  assert.equal(plan.status,'INFEASIBLE')
  assert.deepEqual(plan.conflicts,[id])
  assert.equal(verify(requirements,offers,offers).ok,false)
})

test('malformed, expired, foreign and unsupported data',()=>{
  const [o]=fixture()
  for(const patch of [{currency:'JPY'},{amountMinor:0.5},{amountMinor:-1},{format:''},
    {end:o.start},{start:'today'},{version:0},{extra:true},{offerId:'x'.repeat(65)},
    {providerOrigin:'https://foreign.example'},{expiresAt:'2026-01-02T00:00:00.000Z'}]){
    assert.throws(()=>normalize({...o,...patch},o.providerOrigin))
  }
})

test('partial evidence and bounded searches',()=>{
  assert.equal(solve(base,[],{complete:false}).status,'UNKNOWN')
  assert.equal(solve(base,fixture(),{maxNodes:1}).status,'UNKNOWN')
  assert.equal(solve(base,fixture(),{signal:AbortSignal.abort()}).status,'UNKNOWN')
})

test('version, freshness, certificate integrity',async()=>{
  const offers=fixture()
  const proof=await certificate(base,offers,offers)
  assert.ok((await checkCertificate(JSON.parse(JSON.stringify(proof)))).ok)
  assert.equal(verify(base,offers,offers,Date.parse(at(0))).fresh,false)
  offers[1].version++
  assert.equal(verify(base,offers,proof.selected).ok,false)
  await assert.rejects(checkCertificate({...proof,offers}))
  await assert.rejects(checkCertificate({...proof,req:{...base,budget:9000}}))
  await assert.rejects(checkCertificate({...proof,checks:[]}))
})
