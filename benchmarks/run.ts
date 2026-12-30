import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {scenario,oracle,roles} from './scenarios.ts'
import {solve} from '../engine/index.ts'

const scope:Record<string,string[]>={coverage:['tech','scan'],transfer:['compute','scan'],
  format:['compute','scan'],qualification:['tech'],deadline:['compute','tech','scan'],
  budget:['compute','scan','tech']}

const rows=Array.from({length:256},(_,i)=>{
  const seed=i+1
  const {req,catalogs}=scenario(seed)
  const full=catalogs.flat()
  const expected=oracle(req,full)
  const before=performance.now()
  const b=solve(req,full)
  const fullMs=performance.now()-before
  const reads=[0,1,2]
  let guidedMs=0
  function search(){
    const input=reads.flatMap(n=>catalogs[n])
    const start=performance.now()
    const result=solve(req,input)
    guidedMs+=performance.now()-start
    return result
  }
  let c=search()
  const initially=c.status
  while(c.status==='INFEASIBLE'&&reads.length<6){
    const next=c.conflicts.flatMap(id=>scope[id]??[]).map(r=>3+roles.findIndex(role=>r===role)).find(n=>!reads.includes(n))
    if(next===undefined)break
    reads.push(next)
    c=search()
  }
  function valid(result:typeof b,offers:typeof full){
    return result.status==='VERIFIED' && result.selected.every(o=>offers.some(x=>x.offerId===o.offerId))
      && !!oracle(req,result.selected)
  }
  const agreement=expected ? valid(b,full)&&b.optimal&&b.cost===expected.cost&&b.finish===expected.finish&&
    b.selected.every((o,i)=>o.offerId===expected.selected[i].offerId) : b.status==='INFEASIBLE'
  const discovered=valid(c,reads.flatMap(n=>catalogs[n]))
  const gap=expected&&discovered?(req.objective==='cost'?c.cost-expected.cost:
    (Date.parse(c.finish)-Date.parse(expected.finish))/60000):null
  return {seed,objective:req.objective,agreement,feasible:!!expected,discovered,initially,
    full:b.status,guided:c.status,fullNodes:b.nodes,finalNodes:c.nodes,fullMs,guidedMs,reads,gap,
    falseFull:b.status==='VERIFIED'&&!valid(b,full),falseGuided:c.status==='VERIFIED'&&!discovered}
})
const tasks=rows.length
const sum=(key:'fullMs'|'guidedMs')=>rows.reduce((n,r)=>n+r[key],0).toFixed(2)
const summary={tasks,agreement:rows.filter(r=>r.agreement).length,feasible:rows.filter(r=>r.feasible).length,
  discovered:rows.filter(r=>r.discovered).length,repaired:rows.filter(r=>r.discovered&&r.initially==='INFEASIBLE').length,
  fullRequests:tasks*6,targetRequests:rows.reduce((n,r)=>n+r.reads.length,0)}
console.log(summary)
function losses(objective:string){
 const cohort=rows.filter(r=>r.objective===objective&&r.discovered)
 const worse=cohort.filter(r=>Number(r.gap)>0).sort((a,b)=>Number(b.gap)-Number(a.gap))
 return worse.length+'/'+cohort.length+' worse, largest gap '+(worse[0]?.gap??0)+' '+(objective==='cost'?'cents':'minutes')+' (seed '+(worse[0]?.seed??'none')+')'
}
const report=`# Synthetic catalog evaluation

Node ${process.version}, seeds 1–256. Reproduce with node benchmarks/run.ts. See [raw results](results.json) and [design](README.md).

Full retrieval agreed with the independent oracle on ${summary.agreement}/256 outcomes including tie-breaking. The oracle found ${summary.feasible} feasible tasks.

|Method|Logical reads|Feasible plans|Invalid success claims|Solver time total (ms)|
|---|---:|---:|---:|---:|
|B full|${summary.fullRequests}|${rows.filter(r=>r.full==='VERIFIED'&&!r.falseFull).length}|${rows.filter(r=>r.falseFull).length}|${sum('fullMs')}|
|C guided|${summary.targetRequests}|${summary.discovered}|${rows.filter(r=>r.falseGuided).length}|${sum('guidedMs')}|

Guided search repaired ${summary.repaired} of ${rows.filter(r=>r.initially==='INFEASIBLE').length} initial failures. On ${rows.filter(r=>Number(r.gap)>0).length} discoveries the primary objective was worse than full retrieval. Raw gaps are cents for cost or minutes for finish. C requests the first unread alternative role implicated by the conflict and stops at feasibility or exhaustion of relevant catalogs. Its infeasibility labels apply only to the retrieved subset. This measures a synthetic policy using engine conflicts, independent of browser routing. There were zero external calls. No real-model trials, token measurements or cost estimates. Hypothesis A remains untested.

Among verified discoveries, cost had ${losses('cost')}. Finish time had ${losses('finish')}. Inspect the named seeds in the raw rows. Timings include repeated solver calls for guided retrieval and exclude network and inference latency.
`
if(process.argv.includes('--check')){
  const published=JSON.parse(readFileSync('benchmarks/results.json','utf8'))
  assert.deepEqual(summary,published.summary)
  assert.equal(published.rows.length,tasks)
  function outcome({fullMs,guidedMs,...fields}:typeof rows[number]){
    return fields
  }
  for(const [i,row] of rows.entries()){
    assert.deepEqual(outcome(row),outcome(published.rows[i]),'Benchmark mismatch at seed '+row.seed)
  }
  console.log('All '+tasks+' outcomes match the published rows (excluding timings).')
}else{
  writeFileSync('benchmarks/results.json',JSON.stringify({summary,rows},null,2)+'\n')
  writeFileSync('benchmarks/results.md',report)
}
if(summary.agreement!==tasks||rows.some(r=>r.falseGuided))process.exitCode=1
