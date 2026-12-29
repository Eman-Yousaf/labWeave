import {solve,normalize,verify} from '../engine/index.ts'
import {caps} from './catalog.js'
export function accept(i,origin,rows){
 if(!Array.isArray(rows)||rows.length>8||JSON.stringify(rows).length>24000)throw Error('Invalid catalog size')
 return rows.map(row=>{
  if(row.capability!==caps[i])throw Error('Unexpected capability')
  return normalize({...row,retrievedAt:new Date().toISOString()},origin)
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
