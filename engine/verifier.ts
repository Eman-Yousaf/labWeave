import {identity,requirements,snapshot,ensure,exact,type Offer,type Requirements} from './contracts.ts'

// Only validated JSON values with integer numbers and ASCII property names are hashed.
function canonical(value:unknown):string {
  if (Array.isArray(value)) return '['+value.map(canonical).join(',')+']'
  if (value && typeof value==='object') return '{'+Object.entries(value)
    .sort(([a],[b])=>a<b?-1:a>b?1:0)
    .map(([k,v])=>JSON.stringify(k)+':'+canonical(v)).join(',')+'}'
  return JSON.stringify(value)
}
async function digest(value:unknown) {
  const bytes=new TextEncoder().encode(canonical(value))
  const hash=await crypto.subtle.digest('SHA-256',bytes)
  return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')
}

export type Check = {id:string,ok:boolean}
export function verify(req:Requirements,offers:Offer[],selected:Offer[],now=Date.now()) {
  const checks:Check[]=[]
  function check(id:string,ok:boolean) {checks.push({id,ok})}
  try {
    requirements(req)
    snapshot(offers,now,true)
    ensure(selected.length===3,'Expected three offers')
    snapshot(selected,now,true)
  } catch {
    return {ok:false,fresh:false,checks:[{id:'contract',ok:false}],cost:0,finish:''}
  }
  const [s,t,c]=selected
  const members = new Map(offers.map(o=>[identity(o),o]))
  check('membership',selected.every(o=>{
    const member=members.get(identity(o))
    return member!==undefined && canonical(member)===canonical(o)
  }))
  check('capabilities',s.capability==='scan' && t.capability==='tech' && c.capability==='compute')
  const cost=s.amountMinor+t.amountMinor+c.amountMinor
  const finish=new Date(Math.max(...selected.map(o=>Date.parse(o.end)))).toISOString()
  check('budget',cost<=req.budget)
  check('deadline',finish<=req.deadline)
  check('coverage',t.start<=s.start && s.end<=t.end)
  check('transfer',(Date.parse(c.start)-Date.parse(s.end))/60000>=req.buffer)
  check('qualification',t.qualification===req.qualification)
  check('format',s.format===c.format)
  const fresh=offers.every(o=>Date.parse(o.expiresAt)>now)
  return {ok:checks.every(x=>x.ok),fresh,checks,cost,finish}
}

export async function certificate(req:Requirements,offers:Offer[],selected:Offer[]) {
  const result=verify(req,offers,selected)
  ensure(result.ok && result.fresh,'Cannot certify stale or invalid plan')
  const data=structuredClone({req,offers,selected})
  const payload={schema:'labweave-plan/0.1',solver:'labweave/0.1',status:'VERIFIED',
    ...data,checks:result.checks,snapshotDigest:await digest(data.offers)}
  return {...payload,digest:await digest(payload)}
}

export async function checkCertificate(input:unknown) {
  exact(input,['schema','solver','status','req','offers','selected','checks','snapshotDigest','digest'])
  const {digest:claimed,...payload}=input as Awaited<ReturnType<typeof certificate>>
  ensure(payload.schema==='labweave-plan/0.1' && payload.solver==='labweave/0.1'
    && payload.status==='VERIFIED' && typeof claimed==='string' && claimed.length===64
    && typeof payload.snapshotDigest==='string' && payload.snapshotDigest.length===64,
    'Unsupported certificate')
  const result=verify(payload.req,payload.offers,payload.selected)
  ensure(result.ok && Array.isArray(payload.checks) && payload.checks.length===result.checks.length
    && result.checks.every(({id,ok},i)=>{
      const check=payload.checks[i]
      exact(check,['id','ok'])
      return check.id===id && check.ok===ok
    }),'Invalid assignment or checks')
  // Serialize both preimages before yielding, so external mutations during
  // asynchronous hashing cannot mix two different snapshot revisions.
  const expectedSnapshot=payload.snapshotDigest
  const [snapshotHash,planHash]=await Promise.all([digest(payload.offers),digest(payload)])
  ensure(expectedSnapshot===snapshotHash && claimed===planHash,'Certificate digest mismatch')
  return result
}
