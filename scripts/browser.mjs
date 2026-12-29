// Launch a clean local Chrome profile against a running development server.
import {spawn} from 'node:child_process'
import {mkdtempSync,readFileSync,writeFileSync,rmSync,mkdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {setTimeout as pause} from 'node:timers/promises'
import assert from 'node:assert/strict'
const dir=mkdtempSync(tmpdir()+'/labweave-')
const chrome=spawn(process.env.CHROME||'google-chrome',['--headless','--remote-debugging-port=0','--user-data-dir='+dir,'--no-first-run','about:blank'],{stdio:'inherit'})
let ws
try{
 let port
 for(let i=0;i<100&&!port&&chrome.exitCode===null&&!chrome.signalCode;i++){
  await pause(100)
  try{port=readFileSync(dir+'/DevToolsActivePort','utf8').split('\n')[0]}catch{}
 }
 if(!port)throw Error('Chrome did not start')
 const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()
 ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl)
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject})
 let id=0
 const cmd=(method,params={})=>new Promise((resolve,reject)=>{
  const seq=++id, timer=setTimeout(()=>reject(Error(method+' timeout')),10000)
  ws.onmessage=e=>{
   const m=JSON.parse(e.data)
   if(m.id!==seq)return
   clearTimeout(timer)
   if(m.error)reject(Error(m.error.message))
   else resolve(m.result)
  }
  ws.send(JSON.stringify({id:seq,method,params}))
 })
 async function evaluate(expression){
  const r=await cmd('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})
  if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression)
  return r.result.value
 }
 async function wait(expr){
  for(let i=0;i<80;i++){if(await evaluate(expr))return;await pause(100)}
  throw Error('Timed out waiting for '+expr)
 }
 async function open(port){
  await cmd('Page.navigate',{url:'http://localhost:'+port+'/'})
  await wait("location.port==='"+port+"' && typeof window.labweaveRead==='function'")
 }
 async function submit(status,allow=true,button='#confirm'){
  await evaluate("document.querySelector('"+button+"').click()")
  await wait('!!document.querySelector("dialog[open]")')
  await evaluate('document.querySelector("dialog button[value='+(allow?'yes':'no')+']").click()')
  await wait("document.querySelector('#badge').textContent.startsWith('"+status+"')")
 }
 async function shot(name,width){
  await cmd('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:width<500})
  await pause(200)
  assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'))
  mkdirSync('screenshots',{recursive:true})
  writeFileSync('screenshots/'+name+'.png',Buffer.from((await cmd('Page.captureScreenshot')).data,'base64'))
 }
 await open(8100)
 await submit('UNKNOWN',false)
 await submit('VERIFIED')
 await shot('desktop',1360);await shot('mobile',390)
 await open(8103)
 await evaluate("document.querySelector('input[name=price]').value=40;document.querySelector('form').requestSubmit()")
 await open(8100)
 await submit('INFEASIBLE')
 await submit('VERIFIED',true,'#timeline button')
 assert.equal(await evaluate("window.labweaveRead().offers.at(-1).amountMinor"),2200)
 console.log('Cross-origin workflow passed')
}finally{
 ws?.close();chrome.kill()
 await pause(300);rmSync(dir,{recursive:true,force:true,maxRetries:3})
}
