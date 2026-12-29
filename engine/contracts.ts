export type Offer = {
  offerId: string
  providerOrigin: string
  capability: 'scan' | 'tech' | 'compute'
  start: string
  end: string
  amountMinor: number
  currency: 'USD'
  format: string
  qualification: string
  version: number
  expiresAt: string
  retrievedAt: string
}

export type Requirements = {
  budget: number
  deadline: string
  buffer: number
  qualification: string
  objective: 'cost' | 'finish'
}

const label = {type:'string', pattern:'^[a-zA-Z0-9._ -]{1,64}$'}
const optional = {...label, pattern:'^[a-zA-Z0-9._ -]{0,64}$'}
const date = {type:'string', format:'date-time', pattern:'^[0-9]{4}-.{18}Z$'}
const money = {type:'integer', minimum:0, maximum:1e9}
function shape(properties:Record<string,unknown>) {
  return {type:'object',properties,required:Object.keys(properties), additionalProperties:false}
}
export const requirementsSchema = shape({
  budget:money, deadline:date, buffer:{...money,maximum:10080},
  qualification:label, objective:{enum:['cost','finish']}
})
export const offerSchema = {
  ...shape({
    offerId:label, providerOrigin:{type:'string',format:'uri',maxLength:256},
    capability:{enum:['scan','tech','compute']}, start:date,end:date,
    amountMinor:money,currency:{const:'USD'},format:optional,qualification:optional,
    version:{...money,minimum:1}, expiresAt:date,retrievedAt:date
  }),
  if:{properties:{capability:{const:'tech'}}},
  then:{properties:{qualification:label}},else:{properties:{format:label}}
}

export function ensure(ok:unknown,message:string):asserts ok {
  if (!ok) throw new Error(message)
}
export function exact(value:unknown,keys:string[]):asserts value is Record<string,unknown> {
  ensure(value && typeof value==='object' && !Array.isArray(value)
    && Object.keys(value).length===keys.length && keys.every(k=>Object.hasOwn(value,k)), 'Missing or unsupported fields')
}
function time(s:string) {
  return typeof s==='string' && s.length===24 && Number.isFinite(Date.parse(s))
    && new Date(s).toISOString()===s
}
function integer(n:number,max=1e9) {
  return Number.isInteger(n) && n>=0 && n<=max
}
function name(s:string,empty=false) {
  return typeof s==='string' && ((empty && s==='') || (s.trim().length>0 && /^[a-zA-Z0-9._ -]{1,64}$/.test(s)))
}
export function requirements(r:Requirements) {
  exact(r,requirementsSchema.required)
  ensure(integer(r.budget) && integer(r.buffer,10080) && time(r.deadline)
    && name(r.qualification) && (r.objective==='cost'||r.objective==='finish'),'Unsupported requirements')
}
export function normalize(value:unknown,expectedOrigin:string,now=Date.now(),historical=false):Offer {
  exact(value,offerSchema.required)
  const o=value as Offer
  ensure(typeof expectedOrigin==='string' && expectedOrigin.length<=256 && o.providerOrigin===expectedOrigin,'Wrong provider')
  const url=new URL(expectedOrigin)
  ensure(url.origin===expectedOrigin && (url.protocol==='https:' ||
    (url.protocol==='http:' && ['localhost','127.0.0.1','[::1]'].includes(url.hostname))), 'Invalid origin')
  ensure(integer(o.version) && o.version>0 && name(o.offerId)
    && ['scan','tech','compute'].includes(o.capability) && typeof o.capability==='string','Invalid identity')
  ensure(integer(o.amountMinor) && o.currency==='USD','Invalid USD price')
  ensure(name(o.format,o.capability==='tech') && name(o.qualification,o.capability!=='tech'),'Invalid format or qualification')
  ensure(time(o.start) && time(o.end) && o.start<o.end,'Invalid slot')
  ensure(time(o.retrievedAt) && time(o.expiresAt) && o.retrievedAt<o.expiresAt
    && Date.parse(o.retrievedAt)<=now,'Invalid retrieval or expiry')
  ensure(historical || Date.parse(o.expiresAt)>now,'Expired offer')
  return {...o}
}
export function identity(o:Offer) {return o.providerOrigin+'/'+o.offerId}
export function snapshot(offers:Offer[],now:number,historical=false) {
  ensure(Array.isArray(offers) && offers.length<=240,'Invalid snapshot size')
  const seen=new Set<string>()
  for (const o of offers) {
    normalize(o,o.providerOrigin,now,historical)
    ensure(!seen.has(identity(o)),'Duplicate offer')
    seen.add(identity(o))
  }
}

const hash={type:'string',pattern:'^[a-f0-9]{64}$'}
export const certificateSchema=shape({
  schema:{const:'labweave-plan/0.1'},solver:{const:'labweave/0.1'},status:{const:'VERIFIED'},
  req:requirementsSchema,offers:{type:'array',items:offerSchema,minItems:3,maxItems:240},
  selected:{type:'array',items:offerSchema,minItems:3,maxItems:3},
  checks:{type:'array',items:shape({id:label,ok:{const:true}}),minItems:8,maxItems:8},
  snapshotDigest:hash,digest:hash
})
