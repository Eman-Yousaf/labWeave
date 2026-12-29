import {catalog,filterOffers,read,save,base,offer,names,roles} from './catalog.js'
const i=SITE
window.labweaveRead=args=>({ok:true,offers:filterOffers(catalog(),args?.filter)})
if(location.pathname==='/read.html'){
 addEventListener('message',e=>{
  if(e.source!==parent||e.origin!==ORIGINS[0]||e.data?.action!=='catalog')return
  try{parent.postMessage({offers:filterOffers(catalog(),e.data.query)},e.origin)}
  catch{parent.postMessage({error:'Storage unavailable'},e.origin)}
 })
}else{
 document.querySelector('main').innerHTML=`<article><small>PROVIDER TESTBED · UTC</small><h1>${names[i]} / ${roles[i]}</h1><p>One fixed session · Changes stay in this browser on this site.</p>
 <form><label>Date<input type=date name=day required></label><label>Start<input type=time name=start required></label><label>End<input type=time name=end required></label><label>USD<input type=number name=price step=.01 min=0 max=100000 required></label><label>${i===2?'Qualification':'File format'}<input name=label maxlength=64 pattern="[A-Za-z0-9 ._\\-]+" required></label><label><input type=checkbox name=available> Available</label><button>Save session</button><button type=button class=ghost>Restore sample</button></form><p role=status></p></article>`
 const f=document.querySelector('form'),msg=document.querySelector('[role=status]')
 function load(){
  const r=read(i)
  for(const k of ['day','start','end','price','label']) f.elements[k].value=r[k]
  f.elements.available.checked=r.available
  const listing=offer(i,r,location.origin)
  const state=!r.available?'Unavailable':Date.parse(listing.expiresAt)<=Date.now()?'Expired · save a future session or restore the sample':'Listed until '+listing.expiresAt.slice(0,16).replace('T',' ')+' UTC'
  msg.textContent=names[i]+'-01 · Version '+r.version+' · '+state
 }
 f.onsubmit=e=>{
  e.preventDefault()
  const row={...Object.fromEntries(new FormData(f)),available:f.elements.available.checked}
  if(row.start>=row.end||Date.parse(offer(i,row,location.origin).start)<=Date.now()||!row.label.trim())return msg.textContent='Enter a future start, later end and valid label.'
  save(i,row);load();if(parent!==window)parent.postMessage('catalog-changed',ORIGINS[0])
 }
 f.querySelector('.ghost').onclick=()=>{save(i,base(i));load();if(parent!==window)parent.postMessage('catalog-changed',ORIGINS[0])}
 try{load()}catch{
  msg.textContent='Provider storage is unavailable. Enable site data in this browser to use the editor.'
  f.inert=true
 }
}
