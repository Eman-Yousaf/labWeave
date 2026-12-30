// A fresh Chrome and the real five sites. No profile reuse or live model credentials.
import {spawn,execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,writeFileSync,rmSync,mkdirSync,existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {setTimeout as pause} from 'node:timers/promises'
import assert from 'node:assert/strict'
import {scriptedTurn} from '../tests/scripted-turn.js'
import {origins} from './upstream.mjs'
const dir=mkdtempSync(tmpdir()+'/labweave-')
const chrome=spawn(process.env.CHROME||'google-chrome',['--headless',...(process.env.LABWEAVE_HTTP2==='1'?['--disable-quic']:[]),'--remote-debugging-port=0','--user-data-dir='+dir,'--no-first-run','about:blank'],{stdio:'inherit'})
const sockets=[],requests=[],errors=[]
let credentialLeak=false
const marker='labweave-test-marker'
const screenshotDir='screenshots'
async function connect(url){
 const ws=new WebSocket(url)
 sockets.push(ws)
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject})
 let id=0
 const pending=new Map()
 ws.onmessage=event=>{
  const message=JSON.parse(event.data)
  if(message.method==='Network.loadingFailed')console.warn('Chrome network failure',message.params.type,message.params.errorText)
  if(message.method==='Network.requestWillBeSent'){
   const request=message.params.request
   const target=new URL(request.url)
   if(origins.slice(1).includes(target.origin)){
    requests.push(target.origin+target.pathname)
    if(JSON.stringify(request).includes(marker)||new Headers(request.headers).has('authorization'))credentialLeak=true
   }
  }
  if(message.method==='Runtime.exceptionThrown')errors.push(message.params.exceptionDetails.text)
  pending.get(message.id)?.(message)
 }
 const cmd=(method,params={})=>new Promise((resolve,reject)=>{
  const seq=++id,timer=setTimeout(()=>{pending.delete(seq);reject(Error(method+' timeout'))},method==='Runtime.evaluate'?90000:30000)
  pending.set(seq,m=>{
   pending.delete(seq)
   clearTimeout(timer)
   if(m.error)reject(Error(m.error.message))
   else resolve(m.result)
  })
  ws.send(JSON.stringify({id:seq,method,params}))
 })
 await cmd('Network.enable')
 await cmd('Runtime.enable')
 async function evaluate(expression){
  const r=await cmd('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})
  if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression)
  return r.result.value
 }
 async function wait(expr,attempts=160){
  for(let i=0;i<attempts;i++){
   if(await evaluate(expr))return
   await pause(100)
  }
  throw Error('Timed out waiting for '+expr+' ('+await evaluate("document.querySelector('#badge')?.textContent")+')')
 }
 async function open(index){
  await cmd('Page.navigate',{url:origins[index]+'/'})
  await wait("location.origin==="+JSON.stringify(origins[index])+" && typeof window.labweaveRead==='function' && !!document.querySelector('#ns-input')",600)
 }
 return {cmd,evaluate,wait,open}
}
try{
 let port
 for(let i=0;i<100&&!port&&chrome.exitCode===null&&!chrome.signalCode;i++){
  await pause(100)
  try{port=readFileSync(dir+'/DevToolsActivePort','utf8').split('\n')[0]}catch{}
 }
 if(!port)throw Error('Chrome did not start')
 const json=async(path,method='GET')=>(await fetch('http://127.0.0.1:'+port+'/json/'+path,{method})).json()
 const tab=(await json('list')).find(t=>t.type==='page')
 const {cmd,evaluate,wait,open}=await connect(tab.webSocketDebuggerUrl)
 async function submit(status,allow=true,button='#confirm'){
  await evaluate("document.querySelector('"+button+"').click()")
  await wait('!!document.querySelector("dialog[open]")')
  // Consecutive runs may have identical badges. Wait for the dialog handler first.
  await evaluate(`new Promise(resolve=>{
   const dialog=document.querySelector('dialog')
   dialog.addEventListener('close',()=>resolve(true),{once:true})
   dialog.querySelector('button[value=${allow?'yes':'no'}]').click()
  })`)
  await wait("!document.querySelector('dialog[open]') && document.querySelector('#badge').textContent.startsWith('"+status+"') && !document.querySelector('#req').inert")
 }
 async function shot(name,width){
  await cmd('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:width<500})
  await evaluate('scrollTo(0,0)')
  await pause(200)
  assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'),'Horizontal overflow at '+width)
  mkdirSync(screenshotDir,{recursive:true})
  writeFileSync(screenshotDir+'/'+name+'.png',Buffer.from((await cmd('Page.captureScreenshot')).data,'base64'))
 }
 await open(0)

 await evaluate("document.querySelector('#confirm').focus()")
 async function key(key,code){
  for(const type of ['keyDown','keyUp'])await cmd('Input.dispatchKeyEvent',{type,key,text:key==='Enter'&&type==='keyDown'?String.fromCharCode(13):'',code:key,windowsVirtualKeyCode:code})
 }
 await key('Enter',13)
 await wait("document.querySelector('dialog').open")
 assert.equal(await evaluate("document.activeElement.value"),'no')
 await key('Tab',9)
 assert.equal(await evaluate("document.activeElement.value"),'yes')
 await key('Escape',27)
 await wait("document.querySelector('#badge').textContent.includes('denied')")
 assert.equal(await evaluate("document.activeElement.id"),'confirm')
 assert.equal(requests.length,0)
 console.log('PASS: Enter, default deny, Tab, Escape, focus restored, zero peer requests')
 await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true})
 await cmd('Emulation.setTouchEmulationEnabled',{enabled:true})
 async function tap(selector){
  const point=await evaluate(`(()=>{
   const el=document.querySelector(${JSON.stringify(selector)})
   el.scrollIntoView({block:'center',behavior:'instant'})
   const r=el.getBoundingClientRect()
   return {x:r.left+r.width/2,y:r.top+r.height/2}
  })()`)
  await pause(150)
  await cmd('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]})
  await cmd('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 }
 await tap('#confirm')
 await wait('document.querySelector("dialog").open')
 await tap('dialog button[value=no]')
 await wait('!document.querySelector("dialog").open')
 assert.equal(requests.length,0,'Touch dismissal must not initiate a peer read')
 await cmd('Emulation.setTouchEmulationEnabled',{enabled:false})
 await cmd('Emulation.clearDeviceMetricsOverride')
 console.log('PASS: mobile touch consent dismissal')

 await submit('UNKNOWN',false)
 assert.equal(requests.length,0,'Peer traffic before consent')
 for(const decision of ['decline','allow']){
  const result=await evaluate('('+scriptedTurn.toString()+')('+JSON.stringify(decision)+','+JSON.stringify(marker)+')')
  assert.deepEqual(result,{prompts:1,seenOffer:decision==='allow',denied:decision==='decline',completed:true})
  if(decision==='decline')assert.equal(requests.length,0)
  assert.equal(await evaluate("document.querySelector('#receipts').textContent.includes('Forma-01')"),decision==='allow')
 }
 for(const index of [1,2]){
  const result=await evaluate('('+scriptedTurn.toString()+')("allow",'+JSON.stringify(marker)+','+index+')')
  assert.ok(result.seenOffer&&result.completed&&result.prompts===1)
 }
 requests.length=0
 await evaluate("document.querySelector('#useReads').click()")
 await wait("document.querySelector('#badge').textContent==='VERIFIED · agent reads'")
 assert.equal(requests.length,0)
 console.log('PASS: three delegated bridge responses verified locally without repeat reads')
 await submit('VERIFIED')
 const initial=await evaluate('window.labweaveRead()')
 assert.equal(initial.checks.length,8)
 assert.ok(initial.checks.every(c=>c.ok))
 assert.equal(initial.selection.reduce((s,o)=>s+o.amountMinor,0),8000)
 for(const origin of origins.slice(1,4)){
  assert.ok(requests.includes(origin+'/agent-manifest.json'))
  assert.ok(requests.includes(origin+'/bridge/action-bridge.html'))
 }
 assert.ok(!requests.some(url=>url.startsWith(origins[4]+'/')))
 await shot('desktop',1360);await shot('mobile',390)
 await cmd('Emulation.clearDeviceMetricsOverride')
 await evaluate("document.querySelector('#full').click()")
 await submit('VERIFIED')
 assert.equal(await evaluate("window.labweaveRead().totalMinor"),7200)
 await evaluate("document.querySelector('#full').click()")
 await submit('VERIFIED')
 // Independent provider tab, same visitor. Revalidate the original open workspace.
 const provider=await connect((await json('new?about:blank','PUT')).webSocketDebuggerUrl)
 await provider.open(3)
 await provider.evaluate("document.querySelector('input[name=price]').value=40;document.querySelector('main form').requestSubmit()")
 assert.equal(await provider.evaluate('window.labweaveRead().offers[0].version'),2)
 await provider.cmd('Page.reload')
 await pause(300)
 await provider.wait('typeof window.labweaveRead==="function"&&window.labweaveRead().offers[0].amountMinor===4000')
 await cmd('Page.bringToFront')
 await submit('INFEASIBLE')
 assert.ok(await evaluate("document.querySelector('#change').textContent.includes('invalidated')"))
 await shot('conflict',1360)
 requests.length=0
 await submit('VERIFIED',true,'#timeline button')
 assert.deepEqual([...new Set(requests.map(u=>new URL(u).origin))],[origins[4]])
 const repaired=await evaluate('window.labweaveRead()')
 assert.deepEqual(repaired.requirements,initial.requirements)
 assert.equal(repaired.selection.reduce((s,o)=>s+o.amountMinor,0),7200)
 await shot('repaired',1360)
 const downloads=dir+'/evidence'
 mkdirSync(downloads)
 await cmd('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:downloads})
 await evaluate("document.querySelector('#export').click()")
 const path=downloads+'/labweave.json'
 for(let i=0;!existsSync(path)&&i<50;i++)await pause(100)
 const data=readFileSync(path,'utf8')
 assert.ok(!data.includes(marker))
 execFileSync(process.execPath,['engine/cli.ts',path],{stdio:'inherit'})
 const {root}=await cmd('DOM.getDocument')
 const {nodeId}=await cmd('DOM.querySelector',{nodeId:root.nodeId,selector:'input[type=file]'})
 await cmd('DOM.setFileInputFiles',{nodeId,files:[path]})
 await wait("document.querySelector('#proof').textContent.startsWith('Checks passed')")
 const tampered=JSON.parse(data)
 tampered.req.budget++
 writeFileSync(downloads+'/bad.json',JSON.stringify(tampered))
 await cmd('DOM.setFileInputFiles',{nodeId,files:[downloads+'/bad.json']})
 await wait("document.querySelector('#proof').textContent.startsWith('Rejected')")
 await evaluate("{const field=document.querySelector('#budget');field.value=71;field.dispatchEvent(new Event('input',{bubbles:true}))}")
 await submit('INFEASIBLE')
 await submit('INFEASIBLE',true,'#timeline button')
 assert.ok(await evaluate("document.querySelector('#export').hidden"))
 await evaluate(`{
  const budget=document.querySelector('#budget'),by=document.querySelector('#by')
  budget.value='80'
  by.value='12:00'
  by.dispatchEvent(new Event('input',{bubbles:true}))
 }`)
 await submit('INFEASIBLE')
 assert.ok(await evaluate("window.labweaveRead().conflicts.includes('deadline')"))
 // Isolate two further conflicts. Restore the original price before each.
 for(const [reason,format,minutes] of [['transfer','OBJ',45],['format','PLY',30]]){
  await provider.evaluate(`{
   const f=document.querySelector('main form')
   f.elements.price.value=30
   f.elements.label.value='${format}'
   f.requestSubmit()
  }`)
  await evaluate(`{
   document.querySelector('#by').value='14:00'
   const field=document.querySelector('#buffer')
   field.value=${minutes}
   field.dispatchEvent(new Event('input',{bubbles:true}))
  }`)
  await submit('INFEASIBLE')
  const failed=await evaluate('window.labweaveRead()')
  assert.deepEqual(failed.conflicts,[reason])
  assert.equal(failed.filter.format,'OBJ')
  assert.equal(failed.filter.max,3000)
  assert.equal(failed.filter.after.slice(11,16),minutes===45?'11:45':'11:30')
  requests.length=0
  await submit('VERIFIED',true,'#timeline button')
  assert.deepEqual([...new Set(requests.map(u=>new URL(u).origin))],[origins[4]])
  const fixed=await evaluate('window.labweaveRead()')
  assert.deepEqual(fixed.requirements,failed.requirements)
  assert.equal(fixed.totalMinor,7200)
  assert.ok(fixed.checks.length===8&&fixed.checks.every(c=>c.ok))
  console.log('PASS: '+reason+' conflict repaired by Flux alone')
 }
 await cmd('Network.setBlockedURLs',{urls:[origins[2]+'/agent-manifest.json']})
 await submit('UNKNOWN')
 await cmd('Network.setBlockedURLs',{urls:[]})
 assert.equal(credentialLeak,false)
 assert.deepEqual(errors,[])
 console.log('Chrome passed · five origins, consent, version change, repair, evidence replay, failure states')
}finally{
 for(const ws of sockets)ws.close()
 chrome.kill()
 await pause(300);rmSync(dir,{recursive:true,force:true,maxRetries:3})
}
