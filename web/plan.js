import {solve,normalize,verify} from '../engine/index.ts'
import {caps} from './catalog.js'
export function accept(i,origin,rows){
 if(!Array.isArray(rows)||rows.length>8||JSON.stringify(rows).length>24000)throw Error('Invalid catalog size')
 return rows.map(row=>{
  if(row.capability!==caps[i])throw Error('Unexpected capability')
  const now=Date.now()
  if(!Number.isFinite(Date.parse(row.expiresAt))||Date.parse(row.expiresAt)<=now)
   throw Error('Expired offer at '+origin+'. Open its editor to renew or restore the sample.')
  return normalize({...row,retrievedAt:new Date(now).toISOString()},origin,now)
 })
}
export function diagnose(req,offers){
 const plan=solve(req,offers,{maxMs:150,maxNodes:5000})
 if(plan.status==='VERIFIED'&&!verify(req,offers,plan.selected).ok)throw Error('Independent checks failed')
 if(plan.status==='INFEASIBLE'){
  for(const a of offers.filter(o=>o.capability==='scan'))
   for(const b of offers.filter(o=>o.capability==='tech')){
    const max=req.budget-a.amountMinor-b.amountMinor
    const after=new Date(Date.parse(a.end)+req.buffer*60000).toISOString()
    if(max>=0&&b.qualification===req.qualification&&b.start<=a.start&&b.end>=a.end&&b.end<=req.deadline&&after<req.deadline)
      return {plan,query:{max,after,by:req.deadline,format:a.format}}
   }
 }
 return {plan}
}

// Describe the measured differences for the retrieved slots. Avoid claiming that
// independent minima can be achieved together in a multi-offer catalog.
export function conflictDetails(req,offers,plan){
 if(plan.status!=='INFEASIBLE')return []
 const group=role=>offers.filter(o=>o.capability===role)
 const scanners=group('scan'),staff=group('tech'),machines=group('compute')
 const byRole={scan:'scanner',tech:'technician',compute:'workstation'}
 const cost=o=>o.amountMinor
 const dollars=n=>'$'+(n/100).toFixed(2)
 const details=[]
 function note(id,rows,text){
  details.push({id,offers:rows.map(o=>({providerOrigin:o.providerOrigin,offerId:o.offerId,version:o.version})),text})
 }
 for(const id of plan.conflicts){
  if(id.startsWith('missing:')){
   note(id,[],'No '+byRole[id.slice(8)]+' is listed. Check availability at its provider.')
  }else if(id==='budget'){
   const min=[scanners,staff,machines].reduce((sum,g)=>sum+Math.min(...g.map(cost)),0)
   note(id,offers,min>req.budget?'Cheapest individual slots total '+dollars(min)+' · '+dollars(min-req.budget)+' over budget.':'No combination satisfying the other conflicting requirements fits '+dollars(req.budget)+'.')
  }else if(id==='deadline'){
   const late=offers.filter(o=>o.end>req.deadline)
   note(id,late,late.map(o=>o.offerId+' finishes '+(Date.parse(o.end)-Date.parse(req.deadline))/60000+' min late.').join(' '))
  }else if(id==='qualification'){
   note(id,staff,'Required certification: '+req.qualification+'. Listed: '+[...new Set(staff.map(o=>o.qualification))].join(', ')+'.')
  }else if(id==='coverage'){
   note(id,[...scanners,...staff],'A single technician must be present from scan start through scan end. Check both interval boundaries.')
  }else if(id==='transfer'){
   const gaps=scanners.flatMap(s=>machines.map(c=>(Date.parse(c.start)-Date.parse(s.end))/60000))
   note(id,[...scanners,...machines],'Required transfer: '+req.buffer+' min. '+(gaps.length===1?'Available gap: '+gaps[0]:'Range of listed gaps: '+Math.min(...gaps)+' to '+Math.max(...gaps))+' min.')
  }else if(id==='format'){
   const formats=rows=>[...new Set(rows.map(o=>o.format))].join(', ')
   note(id,[...scanners,...machines],'Scanner output: '+formats(scanners)+'. Accepted inputs: '+formats(machines)+'. No conversion is assumed.')
  }
 }
 return details
}

export function changesSince(before,after){
 const changes=[]
 const fields={start:'start',end:'end',amountMinor:'price',format:'format',qualification:'qualification',expiresAt:'expiry'}
 for(const old of before){
  const next=after.find(o=>o.offerId===old.offerId&&o.providerOrigin===old.providerOrigin)
  if(!next){changes.push(old.offerId+' withdrawn');continue}
  const format=(key,value)=>key==='amountMinor'?'$'+(value/100).toFixed(2):value
  const delta=Object.keys(fields).filter(key=>next[key]!==old[key]).map(key=>fields[key]+' '+format(key,old[key])+' → '+format(key,next[key]))
  if(delta.length||next.version!==old.version)changes.push([old.offerId+' v'+old.version+' → v'+next.version,...delta].join(' · '))
 }
 return changes
}
