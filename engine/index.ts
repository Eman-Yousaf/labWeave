import {identity,requirements,snapshot,type Offer,type Requirements} from './contracts.ts'
import {verify,type Check} from './verifier.ts'
export * from './contracts.ts'
export * from './verifier.ts'

type Options = {maxMs?:number,maxNodes?:number,signal?:AbortSignal,complete?:boolean}
export type Result = {
  status:'UNKNOWN'|'INFEASIBLE'|'VERIFIED'
  selected:Offer[]
  checks:Check[]
  cost:number
  finish:string
  nodes:number
  optimal:boolean
  reason:string
  conflicts:string[]
}

export function solve(req:Requirements,offers:Offer[],options:Options={}):Result {
  const out:Result={status:'UNKNOWN',selected:[],cost:0,finish:'',checks:[],
    conflicts:[],nodes:0,optimal:false,reason:''}
  const max=Math.min(250000,Math.floor(options.maxNodes??100000))
  const stop=performance.now()+Math.min(1000,options.maxMs??250)
  try {
    requirements(req)
    snapshot(offers,Date.now())
  } catch(error) {
    return {...out,reason:String(error)}
  }
  if(options.complete===false) return {...out,reason:'Incomplete provider data'}
  const roles=['scan','tech','compute']
  const groups=roles.map(role=>offers.filter(o=>o.capability===role).sort((a,b)=>
    a.amountMinor-b.amountMinor || (identity(a)<identity(b)?-1:1)))
  let limited=false
  function halt() {
    if(options.signal?.aborted || !(performance.now()<stop && out.nodes<max)) limited=true
    return limited
  }
  if(halt()) return {...out,reason:'Search cancelled or limited'}
  const missing=groups.findIndex(g=>!g.length)
  if(missing>=0) return {...out,status:'INFEASIBLE',conflicts:['missing:'+roles[missing]],reason:'Missing capability'}

  function search(active:string[],firstOnly:boolean) {
    const enabled=new Set(active)
    let best:Offer[]=[]
    let score=Infinity, secondary=Infinity
    const chosen:Offer[]=[]
    function accepts(o:Offer,subtotal:number) {
      if(enabled.has('budget') && subtotal+o.amountMinor>req.budget) return false
      if(enabled.has('deadline') && o.end>req.deadline) return false
      const s=chosen[0]
      if(o.capability==='tech') {
        if(enabled.has('qualification') && o.qualification!==req.qualification) return false
        if(s && enabled.has('coverage') && (o.start>s.start || o.end<s.end)) return false
      }
      if(s && o.capability==='compute') {
        if(enabled.has('format') && o.format!==s.format) return false
        if(enabled.has('transfer') && Date.parse(o.start)<Date.parse(s.end)+60000*req.buffer) return false
      }
      return true
    }
    function visit(domains:Offer[][],cost:number,end:number) {
      if(halt() || (firstOnly && best.length)) return
      out.nodes++
      const lower=cost+domains.reduce((sum,g)=>sum+g[0].amountMinor,0)
      if(enabled.has('budget') && lower>req.budget) return
      // The earliest end in each remaining domain gives a lower bound
      // on completion even when the cheapest offers are different.
      const earliest=domains.reduce((bound,g)=>Math.max(bound,
        Date.parse(g.reduce((min,o)=>o.end<min?o.end:min,g[0].end))),end)
      const a=req.objective==='cost'?lower:earliest
      const b=req.objective==='cost'?earliest:lower
      if(a>score || (a===score && b>secondary)) return
      if(a===score && b===secondary) {
        const i=chosen.findIndex((o,i)=>o!==best[i])
        // A strictly worse prefix cannot win a deterministic tie.
        if(i>=0 && identity(chosen[i])>identity(best[i])) return
      }
      if(!domains.length) {
        best=chosen.slice()
        score=a
        secondary=b
        return
      }
      for(const candidate of domains[0]) {
        if((firstOnly && best.length) || halt()) break
        if(!accepts(candidate,cost)) continue
        chosen.push(candidate)
        const next=cost+candidate.amountMinor
        const rest=domains.slice(1).map(g=>g.filter(o=>accepts(o,next)))
        if(rest.every(g=>g.length)) visit(rest,next,Math.max(end,Date.parse(candidate.end)))
        chosen.pop()
      }
    }
    visit(groups,0,-Infinity)
    return best
  }

  let core=['budget','deadline','coverage','transfer','qualification','format']
  const selected=search(core,false)
  if(selected.length) {
    const {ok,fresh,cost,finish,checks}=verify(req,offers,selected)
    if(!ok || !fresh) return {...out,reason:'Independent verification or freshness failed'}
    return {...out,status:'VERIFIED',cost,finish,checks,selected:selected.map(o=>({...o})),optimal:!limited,
      reason:limited?'Verified incumbent only':'Optimal within supplied snapshot'}
  }
  if(limited) return {...out,reason:'Search cancelled or limited'}
  // Drop each constraint if the smaller set still cannot be satisfied.
  for(const id of core) {
    const trial=core.filter(other=>id!==other)
    const witness=search(trial,true)
    if(limited) break
    if(!witness.length) core=trial
  }
  return {...out,status:'INFEASIBLE',conflicts:core,
    reason:limited?'Conflict minimization incomplete':'Inclusion-minimal conflict for this snapshot'}
}
