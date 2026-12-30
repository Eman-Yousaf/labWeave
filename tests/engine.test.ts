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

test('snapshot changes cannot mutate the selected evidence',()=>{
  const offers=fixture()
  const {selected}=solve(base,offers)
  offers[1].version++
  assert.equal(selected[1].version,1)
  const report=verify(base,offers,selected)
  assert.equal(report.ok,false)
  assert.deepEqual(report.checks.filter(c=>!c.ok),[{id:'membership',ok:false}])
})

test('a node cut after the first leaf preserves a verified incumbent',()=>{
  const offers=fixture()
  offers.push({...offers[2],offerId:'earlier',end:at(800)})
  const limited=solve(base,offers,{maxNodes:4})
  assert.equal(limited.nodes,4)
  assert.equal(limited.status,'VERIFIED')
  assert.ok(!limited.optimal && verify(base,offers,limited.selected).ok)
  assert.equal(limited.finish,base.deadline)
  const full=solve(base,offers)
  assert.ok(full.optimal)
  assert.equal(full.finish,at(800))
  assert.equal(solve(base,offers,{maxMs:0}).status,'UNKNOWN')
})

test('an interrupted diagnosis keeps the exhaustive feasibility conclusion',()=>{
  const result=solve({...base,budget:0},fixture(),{maxNodes:1})
  assert.equal(result.status,'INFEASIBLE')
  assert.match(result.reason,/incomplete/)
  assert.ok(result.conflicts.includes('budget'))
})

test('symmetric maximum-size snapshot prunes tied subtrees deterministically',()=>{
  const offers=fixture().flatMap(o=>Array.from({length:80},(_,i)=>({...o,offerId:o.offerId+i})))
  const result=solve(base,offers.reverse(),{maxNodes:250,maxMs:1000})
  assert.ok(result.optimal)
  assert.deepEqual(result.selected.map(o=>o.offerId),['scan0','tech0','compute0'])
  assert.equal(solve(base,[...offers,{...offers[0],offerId:'extra'}]).status,'UNKNOWN')
})

test('reject mixed revisions, unsupported requirements and unavailable roles',()=>{
  const offers=fixture()
  assert.equal(solve(base,[...offers,{...offers[0],version:2}]).status,'UNKNOWN')
  const unsupported={...base,capacity:3}
  assert.equal(solve(unsupported,offers).status,'UNKNOWN')
  assert.deepEqual(solve(base,offers.slice(1)).conflicts,['missing:scan'])
  assert.equal(verify(base,offers,[offers[1],offers[0],offers[2]]).ok,false)
})

test('certificate guards validate structure, content and digests',async()=>{
  const offers=fixture()
  const proof=await certificate(base,offers,offers)
  const reordered=Object.fromEntries(Object.entries(proof).reverse())
  assert.ok((await checkCertificate(reordered)).ok)
  for(const bad of [
    null, [], {...proof,schema:'unknown'}, {...proof,status:'UNKNOWN'},
    {...proof,diagnostics:{}}, {...proof,selected:offers.slice(1)},
    {...proof,selected:offers.map(o=>({...o,version:2}))},
    {...proof,checks:proof.checks.slice().reverse()},
    {...proof,digest:'0'.repeat(64)}, {...proof,snapshotDigest:'f'.repeat(64)},
    {...proof,offers:offers.slice().reverse()}
  ]) await assert.rejects(checkCertificate(bad))
  await assert.rejects(certificate({...base,budget:7999},offers,offers))
})

test('budget and qualification can conflict jointly even though each is satisfiable',()=>{
  const offers=fixture()
  offers.push({...offers[1],offerId:'other',qualification:'L1',amountMinor:1000})
  const plan=solve({...base,budget:7500},offers)
  assert.deepEqual(plan.conflicts,['budget','qualification'])
})

test('prefix ties and shuffled subsets agree with exhaustive tuple ordering',async()=>{
 const {scenario,oracle}=await import('../benchmarks/scenarios.ts')
 const input=fixture()
 const variants=[...input,{...input[0],offerId:'scan2'}].reverse()
 assert.equal(oracle(base,variants).selected[0].offerId,'scan')
 assert.deepEqual(solve(base,variants).selected,oracle(base,variants).selected)
 for(let seed=257;seed<=1280;seed++){
  const {req,catalogs}=scenario(seed)
  const rows=catalogs.flat().filter((_,i)=>(seed+i)%5!==0).reverse()
  if(seed%3===0)for(const row of rows)row.amountMinor=0
  const expected=oracle(req,rows)
  const actual=solve(req,rows)
  assert.equal(actual.status,expected?'VERIFIED':'INFEASIBLE','seed '+seed)
  assert.deepEqual(actual.selected,expected?.selected??[],'seed '+seed)
 }
})
