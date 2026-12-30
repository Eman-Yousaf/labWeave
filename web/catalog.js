export const names=['LabWeave','Forma','Relay','Vector','Flux']
export const roles=['Workspace','3D scanner','Technician','Workstation','Workstation']
export const caps=['','scan','tech','compute','compute']
export const day=new Date(Date.now()+86400000).toISOString().slice(0,10)
export const stamp=(d,t)=>new Date(d+'T'+t+'Z').toISOString()
const defaults=[null,['10:00','11:00',35],['09:30','11:30',15],['11:30','12:30',30],['12:00','13:00',22]]
export function base(i){
 const [start,end,price]=defaults[i]
 return {start,end,price,day,label:i===2?'Optical':'OBJ',available:true,version:1,updated:Date.now()}
}
function key(i){return 'lw.1.'+i}
export function read(i){
 const saved=JSON.parse(localStorage.getItem(key(i)))
 // Only generated, unedited samples roll over. Preserve all explicit edits.
 if(saved&&(saved.sample===true||saved.version===1)&&saved.day!==day){
  const next={...base(i),sample:true,version:saved.version+1}
  localStorage.setItem(key(i),JSON.stringify(next))
  return next
 }
 return saved||base(i)
}
export function save(i,data){localStorage.setItem(key(i),JSON.stringify({...data,sample:false,version:read(i).version+1,updated:Date.now()}))}
export function offer(i,row,origin){
 return {offerId:names[i]+'-01',providerOrigin:origin,capability:caps[i],start:stamp(row.day,row.start),end:stamp(row.day,row.end),amountMinor:Math.round(row.price*100),currency:'USD',format:i===2?'':row.label,qualification:i===2?row.label:'',version:row.version,expiresAt:new Date(Math.min(Date.parse(stamp(row.day,row.start)),row.updated+86400000)).toISOString(),retrievedAt:new Date().toISOString()}
}
export function catalog(i=SITE,origin=location.origin){
 const row=read(i)
 if(!localStorage.getItem(key(i)))localStorage.setItem(key(i),JSON.stringify(row))
 return row.available?[offer(i,row,origin)]:[]
}
export function filterOffers(list,q){
 return list.filter(o=>!q||(o.amountMinor<=q.max&&o.start>=q.after&&o.end<=q.by&&o.format===q.format))
}
