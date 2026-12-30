import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {accept,diagnose} from '../web/plan.js'
import {day,stamp,read,save,catalog,filterOffers} from '../web/catalog.js'
import {certificate,checkCertificate} from '../engine/index.ts'
const memory=new Map()
Object.assign(globalThis,{localStorage:{getItem:(k:string)=>memory.get(k)??null,setItem:(k:string,v:string)=>memory.set(k,v)}})
const origin=(i:number)=>'http://localhost:'+(8100+i)
const req={budget:8000,deadline:stamp(day,'14:00'),qualification:'Optical',buffer:30,objective:'cost' as const}
test('provider changes, bounded repair and independent replay',async()=>{
 const list=(i:number)=>accept(i,origin(i),catalog(i,origin(i)))
 const input=()=>[1,2,3].flatMap(list)
 const initial=input()
 assert.equal(diagnose(req,initial).plan.cost,8000)
 assert.throws(()=>accept(2,origin(2),[initial[0]]))
 save(3,{...read(3),price:40})
 assert.equal(read(3).version,2)
 assert.equal(read(1).version,1)
 const current=input(),result=diagnose(req,current)
 assert.deepEqual(result.plan.conflicts,['budget'])
 assert.equal(result.query?.max,3000)
 const pool=current.concat(filterOffers(list(4),result.query))
 const repaired=diagnose(req,pool).plan
 assert.equal(repaired.cost,7200)
 assert.equal(repaired.status,'VERIFIED')
 const cert=await certificate(req,pool,repaired.selected)
 assert.ok((await checkCertificate(cert)).fresh)
 cert.req.budget=8900
 await assert.rejects(checkCertificate(cert))
 assert.equal(diagnose({...req,budget:7100},pool).plan.status,'INFEASIBLE')
 save(2,{...read(2),available:false})
 assert.deepEqual(diagnose(req,input()).plan.conflicts,['missing:tech'])
})
test('offline bundle against minimal DOM doubles, including refusal and targeted consent',async()=>{
 const controls=new Map()
 function element(){
  return {value:'',textContent:'',style:{},children:[] as any[],append(...x:any[]){this.children.push(...x)},showModal(){},querySelector(){return null}}
 }
 function get(k:string){if(!controls.has(k))controls.set(k,element());return controls.get(k)}
 for(const [k,v] of Object.entries({budget:'80',qual:'Optical',goal:'cost',by:'14:00',buffer:'30'}))get('#'+k).value=v
 Object.assign(globalThis,{window:globalThis,location:{protocol:'file:'},document:{querySelector:get,createElement:element},addEventListener(){}})
 const html=readFileSync('dist/offline.html','utf8')
 const src=html.match(/src="(data:text\/javascript;base64,[^"]+)"/)![1]
 const previous=globalThis.setInterval
 try{
  Object.assign(globalThis,{setInterval(){}})
  await import(src)
 }finally{globalThis.setInterval=previous}
 const request=async(yes:boolean,repair=false)=>{
  if(repair)get('#timeline').children.at(-1).onclick()
  else get('#req').onsubmit({preventDefault(){}})
  get('dialog').returnValue=yes?'yes':'no'
  get('dialog').onclose()
  await new Promise(done=>setTimeout(done,10))
  return get('#badge').textContent
 }
 assert.match(await request(false),/denied/)
 memory.clear()
 assert.match(await request(true),/^VERIFIED/)
 const api=globalThis as any
 const before=api.labweaveRead()
 const draft={...before.requirements,budget:7500}
 assert.equal(api.labweavePropose(draft).status,'pending user review')
 assert.deepEqual(api.labweaveRead().requirements,before.requirements)
 assert.equal(get('#budget').value,'80')
 get('#budget').focus=()=>{}
 get('#apply').onclick()
 assert.equal(api.labweaveRead().requirements,null)
 assert.equal(get('#export').hidden,true)
 assert.equal(get('#budget').value,75)
 assert.match(await request(true),/^INFEASIBLE/)
 assert.match(await request(true,true),/repaired/)
 assert.equal(get('#export').hidden,false)
})
test('built provider read endpoints enforce exact parent and filter on the provider',async()=>{
 const origins=process.env.ORIGINS?.split(',')||Array.from({length:5},(_,i)=>origin(i))
 for(let i=1;i<5;i++){
  let receive:any
  const sent:any[]=[]
  const parent={postMessage:(data:any,target:string)=>sent.push({data,target})}
  Object.assign(globalThis,{parent,location:{pathname:'/read.html',origin:origins[i]},addEventListener:(type:string,fn:any)=>{if(type==='message')receive=fn}})
  await import('../dist/'+(8100+i)+'/provider.js')
  const message={source:parent,origin:origins[0],data:{action:'catalog'}}
  receive({...message,source:{}})
  receive({...message,origin:'https://unlisted.invalid'})
  assert.equal(sent.length,0)
  receive(message)
  assert.equal(sent[0].target,origins[0])
  const rows=accept(i,origins[i],sent[0].data.offers)
  assert.equal(rows[0].providerOrigin,origins[i])
  receive({...message,data:{action:'catalog',query:{max:1,after:stamp(day,'00:00'),by:req.deadline,format:'OBJ'}}})
  assert.deepEqual(sent[1].data.offers,[])
 }
})
test('conflict measurements and provider change details reflect the supplied slots',async()=>{
 const {changesSince,conflictDetails}=await import('../web/plan.js')
 memory.clear()
 const rows=[1,2,3].flatMap(i=>catalog(i,origin(i)))
 for(const [field,value,check] of [['budget',7900,'$1.00 over'],['qualification','Special','Special'],['buffer',45,'30 min'],['deadline',stamp(day,'12:00'),'30 min late']] as const){
  const constraints={...req,[field]:value}
  const {plan}=diagnose(constraints,rows)
  const details=conflictDetails(constraints,rows,plan)
  assert.ok(details.some((d:any)=>d.text.includes(check)))
 }
 const changed=rows.map(o=>({...o,version:2,end:stamp(day,'13:00')}))
 assert.match(changesSince(rows,changed)[0],/end .*13:00/)
})
test('guided workstation replacement preserves format and transfer constraints',()=>{
 memory.clear()
 const rows=[1,2,3].flatMap(i=>catalog(i,origin(i)))
 const flux=catalog(4,origin(4))
 for(const conflict of ['transfer','format']){
  const r={...req,buffer:conflict==='transfer'?45:30}
  const pool=structuredClone(rows)
  if(conflict==='format')pool[2].format='PLY'
  const result=diagnose(r,pool)
  assert.deepEqual(result.plan.conflicts,[conflict])
  const next=diagnose(r,pool.concat(filterOffers(flux,result.query)))
  assert.equal(next.plan.status,'VERIFIED')
  assert.equal(next.plan.cost,7200)
 }
 assert.equal(diagnose({...req,qualification:'Electrical'},rows).query,undefined)
 assert.equal(diagnose(req,rows.concat(flux)).plan.cost,7200)
 assert.equal(diagnose({...req,objective:'finish'},rows.concat(flux)).plan.cost,8000)
})
test('only generated samples roll forward across UTC dates',()=>{
 memory.clear()
 const old={...read(1),day:'2025-01-01'}
 memory.set('lw.1.1',JSON.stringify(old))
 assert.equal(read(1).day,day)
 assert.equal(read(1).version,2)
 save(1,old)
 assert.equal(read(1).day,old.day)
 assert.equal(read(1).version,3)
})
