// Optional, explicitly initiated paid trial. Synthetic tasks only.
import {scenario,oracle} from './scenarios.ts'
import {verify} from '../engine/index.ts'
import {appendFileSync,mkdirSync} from 'node:fs'
const key=process.env.OTARI_API_KEY
const count=Number(process.argv[2])
if(!key||!Number.isInteger(count)||count<1||count>30||process.argv[3]!=='--allow-paid')
 throw Error('Requires OTARI_API_KEY and an explicit 1-30 task count followed by --allow-paid. Four model calls per task.')
const model='alibaba/qwen3.8-flash'
const settings={model,temperature:0,max_tokens:1400}
const file='.codex-run/trial-'+Date.now()+'.jsonl'
mkdirSync('.codex-run',{recursive:true})
for(let seed=1;seed<=count;seed++){
 const {req,catalogs}=scenario(seed)
 const all=catalogs.flat(), opt=oracle(req,all)
 let tokens=0,calls=0
 const responses:string[]=[]
 let stage='transport'
 let httpStatus:number|undefined
 async function ask(task:string,data:unknown){
  calls++
  stage="transport"
  httpStatus=undefined
  const response=await fetch('https://api.otari.ai/api/v1/chat/completions',{
   method:'POST',redirect:'error',signal:AbortSignal.timeout(60000),
   headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},
   body:JSON.stringify({...settings,messages:[
    {role:'system',content:task},{role:'user',content:JSON.stringify(data)}]})
  })
  httpStatus=response.status
  if(!response.ok)throw Error('Model HTTP '+response.status)
  stage='provider payload'
  const payload=await response.json()
  tokens+=Number(payload.usage?.total_tokens??NaN)
  const content=payload.choices[0].message.content
  if(typeof content!=='string'||content.includes(key!))throw Error('Blocked response')
  responses.push(content)
  return content
 }
 const started=performance.now()
 const record:Record<string,unknown>={seed,provider:'Otari',settings,responses,startedUTC:new Date().toISOString(),feasible:!!opt}
 try{
  const advice=[]
  for(const capability of ['scan','tech','compute']){
   advice.push(await ask('You are the resource specialist. Summarize all available slots, prices, compatibility and relevant tradeoffs for the coordinator. Do not invent data.',{req,offers:all.filter(o=>o.capability===capability)}))
  }
  const reply=await ask('Select exactly one scan, tech and compute. Tech must cover scan and match qualification. Compute format must equal scan format and start at least buffer minutes after scan end. Sum amountMinor within budget in cents. All end by deadline. Optimize objective (finish means latest end), then the other objective. Use raw data to check specialist advice. Return JSON only {"ids":["scan ID","tech ID","compute ID"]} or {"ids":[]} if infeasible.',{req,all,advice})
  stage='coordinator output'
  record.reply=reply
  const ids=JSON.parse(reply).ids
  if(!Array.isArray(ids)||![0,3].includes(ids.length)||ids.some(id=>typeof id!=='string'))throw Error()
  const claimed=ids.length>0
  const result=verify(req,all,ids.map(id=>all.find(o=>o.offerId===id)!))
  Object.assign(record,{claimed,valid:result.ok,falseClaim:claimed&&!result.ok,missed:!!opt&&!result.ok,
    gap:opt&&result.ok?(req.objective==='cost'?result.cost-opt.cost:(Date.parse(result.finish)-Date.parse(opt.finish))/60000):null})
 }catch{record.error=stage;record.httpStatus=httpStatus}
 appendFileSync(file,JSON.stringify({...record,calls,tokens,elapsedMs:performance.now()-started})+'\n')
 if(record.error&&stage!=='coordinator output')break
}
console.log(file)
