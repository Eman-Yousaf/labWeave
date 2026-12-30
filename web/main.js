import {requirements,certificate,checkCertificate} from '../engine/index.ts'
import {accept,diagnose,conflictDetails,changesSince} from './plan.js'
import {day,stamp,names,roles,catalog,filterOffers,read,save,base} from './catalog.js'
const $=s=>document.querySelector(s), money=n=>'$'+(n/100).toFixed(2), time=s=>s.slice(11,16)
const offline=location.protocol==='file:', origins=offline?names.map((_,i)=>'https://sample'+i+'.invalid'):ORIGINS
const dialog=$('dialog'),form=$('#req'),panel=$('#timeline'),badge=$('#badge')
let wasVerified=false,req,offers=[],plan,query,used=false,busy=false
$('#date').value=day
$('#guide').textContent=GUIDE
$('#scope').textContent=offline?'Offline samples · Edits affect this file in this browser only.':'Separate test origins · Edit in this page to keep the same storage partition. Revalidate after any change.'
function reset(msg='Requirements changed'){
 wasVerified=false;plan=query=req=null;offers=[];used=false
 badge.textContent=msg;badge.className=''
 $('#proposal').hidden=true;$('#export').hidden=true;$('#change').textContent=''
 $('#checks').textContent='No active verification'
 $('#confirm').textContent='Confirm & review access →'
 draw()
}
form.oninput=()=>{reset();displayReceipts()}
function values(){
 return {budget:Math.round(+$('#budget').value*100),buffer:+$('#buffer').value,deadline:stamp($('#date').value,$('#by').value),qualification:$('#qual').value,objective:$('#goal').value}
}
function propose(r){
 try{
  requirements(r)
  if(busy||dialog.open||!r.deadline.endsWith(':00.000Z'))throw Error('Use whole minutes when idle')
  $('#date').value=r.deadline.slice(0,10);$('#by').value=time(r.deadline);$('#budget').value=r.budget/100
  $('#buffer').value=r.buffer;$('#qual').value=r.qualification;$('#goal').value=r.objective
  reset('Draft · review required');return {ok:true}
 }catch(e){return {ok:false,reason:e.message}}
}
window.labweavePropose=value=>{
 try{
  const r=structuredClone(value)
  requirements(r)
  if(busy||dialog.open||!r.deadline.endsWith(':00.000Z'))throw Error('Use whole minutes when idle')
  const review=$('#proposal')
  $('#proposed').textContent=[money(r.budget),r.deadline.slice(0,16).replace('T',' ')+' UTC',r.buffer+' min transfer',r.qualification,r.objective==='cost'?'Lowest cost':'Earliest finish'].join(' · ')
  review.hidden=false
  $('#apply').onclick=()=>{
   const result=propose(r)
   if(result.ok){review.hidden=true;$('#budget').focus()}
  }
  $('#dismiss').onclick=()=>{review.hidden=true}
  return {ok:true,status:'pending user review',proposal:r}
 }catch(e){return {ok:false,reason:e.message}}
}
window.labweaveRead=()=>{
 let draft=null
 try{const value=values();requirements(value);draft=value}catch{}
 return structuredClone({ok:true,draft,peers:origins.slice(1),requirements:req??null,
  offers,status:plan?.status||badge.textContent,conflicts:plan?.conflicts??[],details:plan?conflictDetails(req,offers,plan):[],filter:query??null,
  totalMinor:plan?.cost,finishUTC:plan?.finish,optimalWithinSnapshot:plan?.optimal,selection:plan?.selected??[],checks:plan?.checks??[]})
}
$('#draft').onclick=()=>{
 const m=/^Scan with ([\w.-]+) technician and process by (1[0-2]|[1-9]) (AM|PM) for \$(\d+(?:\.\d{1,2})?) with (\d+) minutes transfer$/i.exec($('textarea').value.trim())
 const r=m&&propose({budget:Math.round(m[4]*100),buffer:+m[5],qualification:m[1],objective:$('#goal').value,deadline:stamp($('#date').value||day,String(+m[2]%12+(m[3].toUpperCase()==='PM'?12:0)).padStart(2,'0')+':00')})
 $('#feedback').textContent=r?.ok?'Review the draft below.':r?.reason||'Unsupported request. Enter requirements manually.'
}
async function fetchRows(i,q,signal){
 if(offline)return filterOffers(catalog(i,origins[i]),q)
 if(OFFICIAL){
  const {readPeer}=await import('./discovery.js')
  try{return await readPeer(origins[i],q,signal)}
  catch{throw Error(names[i]+' unavailable. Check the provider network, frame permissions and storage.')}
 }
 return new Promise((resolve,reject)=>{
  const f=document.createElement('iframe');f.hidden=true
  function end(rows){clearTimeout(timer);removeEventListener('message',receive);f.remove();rows?resolve(rows):reject(Error(names[i]+' unavailable or storage denied'))}
  const timer=setTimeout(()=>end(),5000)
  function receive(e){if(e.source===f.contentWindow&&e.origin===origins[i])end(e.data?.offers)}
  addEventListener('message',receive)
  f.onload=()=>f.contentWindow.postMessage({action:'catalog',query:q},origins[i])
  f.src=origins[i]+'/read.html';document.body.append(f)
 })
}
function describe(q){return q.format+' workstation ≤ '+money(q.max)+' · start ≥ '+q.after.slice(0,16).replace('T',' ')+' UTC · finish by '+q.by.slice(0,16).replace('T',' ')+' UTC'}
const receipts=new Map()
function displayReceipts(){
 const ready=!$('#full').checked&&[1,2,3].every(i=>receipts.has(i))
 $('#useReads').hidden=!ready
 $('#receipts').textContent=[...receipts].map(([i,rows])=>names[i]+' · '+rows.map(o=>o.offerId+' v'+o.version+' '+money(o.amountMinor)).join(', ')).join(' / ')
}
if(!offline&&OFFICIAL)window.labweaveReceipt=(origin,rows)=>{
 const i=origins.indexOf(origin)
 if(i<1||i>3)return
 receipts.delete(i)
 try{
  const valid=accept(i,origin,rows)
  if(valid.length)receipts.set(i,valid)
 }catch{}
 displayReceipts()
}
$('#useReads').onclick=()=>{if(form.reportValidity())run(false,true)}
async function run(repair=false,reuse=false){
 if(busy||dialog.open)return
 try{
  const r=values();requirements(r)
  $('#proposal').hidden=true
  const q=repair?query:null, ids=repair?[4]:used||$('#full').checked?[1,2,3,4]:[1,2,3]
  let fresh
  if(reuse){
   if($('#full').checked||![1,2,3].every(i=>receipts.has(i)))throw Error('Missing agent reads')
   fresh=[1,2,3].flatMap(i=>receipts.get(i))
   used=false
  }else{
  $('#permission').textContent=(offline?'Read offline samples from ':'Read network metadata, availability, prices and compatibility from ')+ids.map(i=>origins[i]).join(', ')+(q?'. Send filter: '+describe(q):'. No requirements sent.')
  dialog.returnValue='no';dialog.showModal()
  await new Promise(done=>dialog.onclose=done)
  if(dialog.returnValue!=='yes')return reset('UNKNOWN · permission denied')
  if(repair&&(!q||q!==query))return reset('Stale · revalidate before repair')
  busy=true;form.inert=true;panel.inert=true;$('#providers').inert=true
  badge.textContent='Reading offers…';badge.className='';$('#export').hidden=true
  const controller=new AbortController()
  const timeout=setTimeout(()=>controller.abort(),10000)
  try{
   fresh=(await Promise.all(ids.map(async i=>{
    const rows=accept(i,origins[i],await fetchRows(i,q,controller.signal))
    if(q&&filterOffers(rows,q).length!==rows.length)throw Error('Provider returned offers outside the requested filter')
    return rows
   }))).flat()
  }finally{clearTimeout(timeout);controller.abort()}
  }
  receipts.clear();displayReceipts()
  const changes=repair?['Targeted read · '+fresh.length+' matching offers']:changesSince(offers,fresh)
  const comparison=repair&&plan?.conflicts.length?'Requested alternative for '+plan.conflicts.join(' + ')+' · Flux ≤ '+money(q.max)+' · ':''
  const previous=wasVerified?'VERIFIED':plan?.status
  req=r;offers=repair?[...offers,...fresh]:fresh;used||=repair||!!$('#full').checked
  const result=diagnose(req,offers);plan=result.plan;wasVerified=plan.status==='VERIFIED';query=used?null:result.query
  $('#change').textContent=(changes.length&&previous==='VERIFIED'?'Previous snapshot invalidated. ':'')+comparison+changes.join(' / ')
  badge.textContent=plan.status+(plan.status==='VERIFIED'?' · '+(repair?'repaired':reuse?'agent reads':previous?'rechecked':'snapshot'):' · known offers')
  badge.className=plan.status==='VERIFIED'?'ok':'warn'
  $('#checks').textContent=''
  if(plan.checks.length){
   const labels={membership:'Snapshot membership',capabilities:'Required roles',budget:'Total cost',deadline:'Deadline',coverage:'Full supervision',transfer:'Transfer time',qualification:'Qualification',format:'File format'}
   for(const check of plan.checks){
    const line=document.createElement('span')
    line.textContent=(check.ok?'✓ ':'× ')+(labels[check.id]||check.id)
    $('#checks').append(line)
   }
  }else $('#checks').textContent=plan.conflicts.join(' + ')||plan.reason
  $('#confirm').textContent='Revalidate offers ↻'
  $('#export').hidden=plan.status!=='VERIFIED'
  draw()
 }catch(e){reset('UNKNOWN · '+e.message)}
 finally{busy=false;form.inert=false;panel.inert=false;$('#providers').inert=false}
}
form.onsubmit=e=>{e.preventDefault();run()}
function repairSummary(){
 if(!used||!plan?.finish)return ''
 const original=offers.find(o=>o.capability==='compute'&&o.providerOrigin===origins[3])
 const chosen=plan.selected[2]
 if(!original||chosen.providerOrigin!==origins[4])return ''
 return 'Workstation comparison · '+[original,chosen].map(o=>o.offerId+' '+money(o.amountMinor)+' · ends '+time(o.end)+' UTC').join(' → ')
}
function draw(){
 panel.classList?.remove('stale')
 const rows=plan?.selected.length?plan.selected:offers
 panel.innerHTML='<small>01 &nbsp; / &nbsp; DEPENDENCIES &nbsp; · &nbsp; UTC</small><h2>Session timeline</h2>'
 function add(tag,str,cls=''){const el=document.createElement(tag);el.className=cls;el.textContent=str;panel.append(el);return el}
 if(!rows.length){
  for(const title of ['01    Capture   /   3D scanner','02    Supervise   /   full coverage','03    Process   /   after transfer'])add('div',title,'empty')
  add('p',plan?.reason||'Waiting for approved provider data.')
 }else{
  const start=Math.min(...rows.map(o=>Date.parse(o.start))),span=Math.max(...rows.map(o=>Date.parse(o.end)))-start
  const sameDay=rows.every(o=>o.start.slice(0,10)===req.deadline.slice(0,10)&&o.end.slice(0,10)===req.deadline.slice(0,10))
  const clock=value=>sameDay?time(value):value.slice(0,16).replace('T',' ')
  add('p',(sameDay?req.deadline.slice(0,10)+' · ':'')+'Select a session for source details')
  const axis=add('div','','axis')
  for(const fraction of [0,.5,1]){
   const label=document.createElement('span')
   label.textContent=clock(new Date(start+span*fraction).toISOString())
   axis.append(label)
  }
  for(const o of rows){
   const d=add('details','','slot'),s=document.createElement('summary')
   s.textContent=o.offerId+'   /   '+clock(o.start)+' – '+clock(o.end)+'   ·   '+money(o.amountMinor)
   const bar=document.createElement('div');bar.className=o.capability
   bar.style.marginLeft=(Date.parse(o.start)-start)*100/span+'%';bar.style.width=(Date.parse(o.end)-Date.parse(o.start))*100/span+'%'
   s.append(bar);d.append(s)
   const info=document.createElement('p');info.textContent=o.providerOrigin+' · v'+o.version+' · '+(o.format||o.qualification)+' · '+o.start+' – '+o.end+' · fetched '+o.retrievedAt+' · expires '+o.expiresAt;d.append(info)
  }
  if(plan.finish){
   if(repairSummary())add('p',repairSummary(),'comparison')
   add('strong',money(plan.cost)+' / '+money(req.budget)+'    ·    Finish '+clock(plan.finish)+' UTC')
   const [scan,tech,compute]=plan.selected
   const gap=(Date.parse(compute.start)-Date.parse(scan.end))/60000
   add('p',tech.qualification+' supervision covers the scan. '+scan.format+' is accepted after a '+gap+' min gap ('+req.buffer+' min required).')
  }
  add('p',plan.reason+' · '+plan.nodes+' nodes checked')
  add('p','Earliest evidence expiry · '+offers.map(o=>o.expiresAt).sort()[0].slice(0,16).replace('T',' ')+' UTC','expiry')
 }
 if(plan)for(const item of conflictDetails(req,offers,plan))add('p',item.text,'warn')
 if(query){add('p','Keep scan and technician. Ask Flux for a '+describe(query),'warn');add('button','Review targeted request →').onclick=()=>run(true)}
 else if(used&&plan.status==='INFEASIBLE')add('p','Alternative search exhausted. Review provider slots or requirements.')
}
draw()
function stale(){
 receipts.clear();displayReceipts()
 if(!plan)return
 $('#change').textContent='The snapshot may have changed or expired. Read the catalogs again.'
 plan=null;query=null;badge.textContent='Stale · revalidate';badge.className='warn'
 $('#export').hidden=true;$('#checks').textContent='Revalidation required'
 $('#timeline').classList?.add('stale')
 panel.querySelector('button')?.remove()
}
setInterval(()=>{if([...receipts.values()].flat().some(o=>Date.parse(o.expiresAt)<=Date.now())){receipts.clear();displayReceipts()}if(!busy&&offers.some(o=>Date.parse(o.expiresAt)<=Date.now()))stale()},1000)
for(let i=1;i<origins.length;i++){
 const b=document.createElement('button');b.className='ghost'
 b.textContent=names[i]+' / '+roles[i]+' · '+origins[i]
 $('#sites').append(b)
 b.onclick=()=>{
  const box=$('#edit');box.replaceChildren()
  if(offline){
   box.innerHTML='<label>Sample price · USD<input type=number min=0 max=100000 step=.01 required></label><button>Save price</button> <button class=ghost>Restore</button>'
   const price=box.querySelector('input')
   try{price.value=read(i).price}catch{box.textContent='Local storage is unavailable for this file. Run the sites in a browser with storage enabled.';return}
   box.querySelector('button').onclick=()=>{if(price.reportValidity()){save(i,{...read(i),price:+price.value});stale();box.replaceChildren()}}
   box.querySelector('.ghost').onclick=()=>{save(i,base(i));stale();box.replaceChildren()}
  }else{
   const f=document.createElement('iframe');f.src=origins[i];f.title=names[i]+' catalog';box.append(f)
   const close=document.createElement('button');close.textContent='Close editor';close.onclick=()=>box.replaceChildren();box.append(close)
  }
 }
}
addEventListener('message',e=>{
 if(e.source===$('#edit iframe')?.contentWindow&&origins.slice(1).includes(e.origin)&&e.data==='catalog-changed')stale()
})
$('#export').onclick=async()=>{
 try{
  const active=plan
  const data=await certificate(req,offers,active.selected)
  if(plan!==active||busy)return
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download='labweave.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }catch(e){$('#change').textContent=e.message}
}
$('input[type=file]').onchange=async e=>{
 try{
  const file=e.target.files[0];if(!file||file.size>500000)throw Error('Choose a JSON file ≤ 500 KB')
  const v=await checkCertificate(JSON.parse(await file.text()))
  $('#proof').textContent='Checks passed · '+money(v.cost)+' · '+(v.fresh?'within expiry':'stale')+' · no live refresh'
 }catch(err){$('#proof').textContent='Rejected · '+err.message}
}
const m=METRICS
if(m){
 $('#metrics').textContent=m.agreement+' / '+m.tasks+' exhaustive matches · '+m.discovered+' feasible found · '+m.repaired+' repairs. Simulated reads, full vs guided:'
 for(const [name,n] of [['Full',m.fullRequests],['Guided',m.targetRequests]]){
  const p=document.createElement('p');p.textContent=name+' · '+n
  const meter=document.createElement('progress');meter.max=m.fullRequests;meter.value=n;p.append(meter);$('#metrics').append(p)
 }
 $('#metrics').append('Guided objective worse in '+m.worse+' cases. No live model trials.')
}
