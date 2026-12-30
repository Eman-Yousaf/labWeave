import type {Offer,Requirements} from '../engine/index.ts'

export const at = (minutes:number) => new Date(Date.UTC(2099,0,1,0,minutes)).toISOString()
export const roles = ['scan','tech','compute'] as const
export const base:Requirements = {budget:8000,deadline:at(840),buffer:15,qualification:'L2',objective:'cost'}

export function fixture():Offer[] {
  return roles.map((capability,i)=>({
    capability,offerId:capability,providerOrigin:'https://'+capability+'.example',
    amountMinor:[3500,1500,3000][i],currency:'USD',start:at([600,600,675][i]),
    end:at([660,660,840][i]),format:'OBJ',qualification:'L2',version:1,
    expiresAt:at(0),retrievedAt:new Date(Date.UTC(2026,0,1)).toISOString()
  }))
}

export function scenario(seed:number) {
  let state = seed
  function pick(n:number) {
    state = (Math.imul(state,1664525)+1013904223)>>>0
    return Math.floor(state/4294967296*n)
  }
  for(let i=0;i<5;i++)pick(1)
  const req:Requirements = {...base,objective:seed%2?'finish':'cost',budget:5000+500*pick(11),
    buffer:15*pick(4),deadline:at(750+pick(7)*15)}
  const catalogs:Offer[][]=[]
  for(let i=0;i<6;i++) {
    const role=i%3
    const catalog=[]
    for(const slot of [fixture()[role],fixture()[role]]) {
      const start=[570,540,630][role]+pick(6)*15
      slot.start=at(start)
      slot.end=at(start+[60,120,75][role])
      slot.providerOrigin='https://p'+i+'.example'
      slot.offerId='slot'+i+catalog.length
      slot.amountMinor=500+pick(15)*250
      slot.format=pick(3)?'OBJ':'STL'
      slot.qualification=pick(4)?'L2':'L1'
      catalog.push(slot)
    }
    catalogs.push(catalog)
  }
  return {req,catalogs}
}

// Deliberately independent. Only valid, fresh canonical fixtures are in scope.
export function oracle(req:Requirements, all:Offer[]) {
  const [scans,staff,machines] = roles.map(r=>all.filter(o=>o.capability===r))
  const solutions=[]
  for(const s of scans) for(const t of staff) for(const m of machines) {
    const cost=s.amountMinor+t.amountMinor+m.amountMinor
    const finish=[s.end,t.end,m.end].sort()[2]
    if(t.start>s.start || t.end<s.end || req.qualification!==t.qualification)continue
    if(Date.parse(m.start)-Date.parse(s.end)<60000*req.buffer || s.format!==m.format)continue
    if(cost>req.budget || finish>req.deadline)continue
    const selected=[s,t,m]
    solutions.push({cost,finish,selected,key:selected.map(o=>o.providerOrigin+'/'+o.offerId).join('\u0000')})
  }
  return solutions.sort((a,b)=>{
    const cost=a.cost-b.cost, time=Date.parse(a.finish)-Date.parse(b.finish)
    return (req.objective==='finish'?time||cost:cost||time) || (a.key===b.key?0:a.key<b.key?-1:1)
  })[0]
}
