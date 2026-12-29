// Node integration only. The real runtime compiles the built sites. HTTP, storage,
// window transport and model responses are test doubles. No browser or live inference.
import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {registerHooks} from 'node:module'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {homedir} from 'node:os'

const dir=resolve(import.meta.dirname,'../dist')
const upstream=process.env.AGENTIC_WEB || resolve(homedir(),'.codex-run/upstream-agentic-web')
const runtime=[dir+'/8100/runtime',resolve(upstream,'skills/agentify-website/runtime')]
  .find(path=>existsSync(path+'/engine.js'))
const skip=!runtime||!existsSync(dir+'/8100/runtime/engine.js')?'Build sites with the official runtime to enable this test':false
const root=dir+'/8100/'
const providers=['Forma','Relay','Vector','Flux']

for(const [i,name] of providers.entries()) for(const decision of ['decline','allow'])
test('reference engine with scripted model • '+decision+' '+name,{skip},async t=>{
  const question='Ask '+name+' about prices.'
  const delegate=name.toLowerCase()+'_network'
  const assistant=name.toLowerCase()+'_assistant'
  const {Engine}=await import(pathToFileURL(runtime+'/engine.js').href)
  const {ActionBridgeClient,serveActionBridge}=await import(pathToFileURL(runtime+'/action-transport.js').href)
  const manifest=JSON.parse(readFileSync(root+'agent-manifest.json','utf8'))
  const caller=process.env.ORIGINS?.split(',')[0]||'http://localhost:8100'
  const peer=manifest.allowed_peers[i]
  const files=new Map([[caller,root],[peer,dir+'/'+(8101+i)+'/']])
  const token='local-only-test-marker'
  const memory=new Map()
  const observations:string[]=[]
  const prompts:string[]=[]
  const results:string[]=[]
  let permitted=false
  const globals:any=globalThis
  const saved=new Map()
  function set(key:string,value:any){
    saved.set(key,Object.getOwnPropertyDescriptor(globals,key))
    Object.defineProperty(globals,key,{configurable:true,writable:true,value})
  }
  t.after(()=>{
    for(const [key,descriptor] of saved) {
      if(descriptor)Object.defineProperty(globals,key,descriptor)
      else delete globals[key]
    }
  })
  set('location',new URL(caller))
  set('window',{labweaveRead:()=>({budget:8000})})
  set('localStorage',{getItem:(k:string)=>memory.get(k)??null,setItem:(k:string,v:string)=>memory.set(k,v)})
  const hook=registerHooks({resolve(spec,context,next){
    if(spec===caller+'/site-actions.js'||spec===peer+'/bridge/bridge-actions.js'||spec==='/catalog.js'){
      const url=new URL(spec,peer)
      return {shortCircuit:true,url:pathToFileURL(files.get(url.origin)!+url.pathname.slice(1)).href}
    }
    return next(spec,context)
  }})
  t.after(()=>hook.deregister())
  // Replace the iframe and channel only. Let the official server perform its
  // caller-origin, action, input and receipt checks against the real modules.
  t.mock.method(ActionBridgeClient.prototype,'connect',async function(this:any){
    assert.ok(permitted)
    assert.equal(new URL(this.url).origin,peer)
  })
  t.mock.method(ActionBridgeClient.prototype,'request',async function(this:any,type:string,payload:any={}){
    observations.push(type)
    assert.ok(!JSON.stringify(payload).includes(token))
    const previous=globals.window
    const listeners:any={}
    const parent={postMessage(){}}
    globals.window={parent,addEventListener:(name:string,cb:any)=>listeners[name]=cb}
    globals.location=new URL(this.url)
    try{
      await serveActionBridge()
      let reply:any
      const port:any={start(){},postMessage:(message:any)=>reply=message}
      listeners.message({source:parent,origin:caller,data:{protocol:'nsdeploy-actions-v1',type:'connect'},ports:[port]})
      await port.onmessage({data:{id:1,type,...payload}})
      assert.ok(reply.ok,reply.error)
      return reply.value
    }finally{
      listeners.pagehide?.()
      globals.window=previous
      globals.location=new URL(caller)
    }
  })
  set('fetch',async (input:string,init:any={})=>{
    const url=new URL(input)
    const headers=new Headers(init.headers)
    if(url.href===manifest.llm_router.base_url+'/chat/completions'){
      assert.equal(headers.get('authorization'),'Bearer '+token)
      const {messages,tools}=JSON.parse(init.body)
      const agent=tools.some((tool:any)=>tool.function.name===delegate)?"labweave_assistant":assistant
      const outputs=messages.filter((m:any)=>m.role==='tool')
      results.push(...outputs.map((m:any)=>m.content))
      const next=outputs.length===0?'website_read_snapshot':
        agent==='labweave_assistant'&&outputs.length===1?delegate:null
      observations.push(agent)
      if(next)assert.ok(tools.some((tool:any)=>tool.function.name===next),JSON.stringify(tools))
      const args=next===delegate?{request:question}:{}
      const delta=next?{tool_calls:[{index:0,id:agent+outputs.length,function:{name:next,arguments:JSON.stringify(args)}}]}:
        {content:agent+' finished'}
      const chunk={model:'scripted',choices:[{index:0,delta,finish_reason:next?'tool_calls':'stop'}]}
      return new Response('data: '+JSON.stringify(chunk)+'\n\ndata: [DONE]\n\n',{headers:{'Content-Type':'text/event-stream'}})
    }
    observations.push(url.href)
    assert.ok(!headers.has('authorization')&&!JSON.stringify([url.href,init]).includes(token))
    assert.ok(url.origin===caller||url.origin===peer&&permitted)
    assert.match(url.pathname,/^\/(bridge\/)?[a-z_.-]+\.json$/)
    return new Response(readFileSync(files.get(url.origin)!+url.pathname.slice(1)),{headers:{'Content-Type':'application/json'}})
  })
  const engine=new Engine({originUrl:caller,byokKey:token,modelOverride:'scripted'})
  engine.onConsent=async(info:any)=>{
    prompts.push(info.peerOrigin)
    permitted=decision==='allow'
    return decision
  }
  const turn=await engine.runTurn(question)
  assert.equal(turn.text,'labweave_assistant finished')
  assert.deepEqual(prompts,[new URL(peer).host])
  assert.match(results.join(' '),/8000/)
  if(decision==='decline'){
    assert.ok(!observations.some(value=>value.startsWith(peer)||value===assistant))
    assert.match(results.join(' '),/declined/i)
  }else{
    assert.ok(observations.includes('execute'),JSON.stringify({observations,results}))
    assert.match(results.join(' '),new RegExp(name+'-01'))
    assert.match(results.join(' '),new RegExp(String([3500,1500,3000,2200][i])))
    assert.match(results.join(' '),new RegExp(assistant+' finished'))
    // Planner uses the bridge receipt directly, independently of model turns.
    const {readPeer}=await import(pathToFileURL(root+'discovery.js').href)
    const signal=new AbortController().signal
    const rows=await readPeer(peer,null,signal)
    assert.equal(rows[0].offerId,name+'-01')
    assert.equal(rows[0].providerOrigin,peer)
    const filter={max:0,after:rows[0].start,by:rows[0].end,format:'OBJ'}
    assert.deepEqual(await readPeer(peer,filter,signal),[])
    await assert.rejects(readPeer('https://unlisted.invalid',null,signal),/outside peer policy/)
  }
})

test('reference engine delegates a requested proposal to the editor without peer contact',{skip},async t=>{
  const {Engine}=await import(pathToFileURL(runtime+'/engine.js').href)
  const caller=process.env.ORIGINS?.split(',')[0]||'http://localhost:8100'
  const globals:any=globalThis
  const draft={budget:8000,buffer:30,qualification:'Optical',objective:'cost',deadline:'2099-01-01T14:00:00.000Z'}
  const desired={...draft,budget:7500}
  const pending:any[]=[]
  const hook=registerHooks({resolve(spec,context,next){
    if(spec===caller+'/site-actions.js')return {shortCircuit:true,url:pathToFileURL(root+'site-actions.js').href}
    return next(spec,context)
  }})
  const saved=new Map(['location','fetch','window'].map(key=>[key,Object.getOwnPropertyDescriptor(globals,key)]))
  t.after(()=>{
    hook.deregister()
    for(const [key,descriptor] of saved){
      if(descriptor)Object.defineProperty(globals,key,descriptor)
      else delete globals[key]
    }
  })
  const question='Draft with a $75 budget, keeping all other fields.'
  globals.window={
    labweaveRead:()=>({ok:true,draft}),
    labweavePropose:(proposal:any)=>{pending.push(proposal);return {ok:true,status:'pending user review'}}
  }
  globals.location=new URL(caller)
  const calls:string[]=[]
  globals.fetch=async(input:string,init:any={})=>{
    const url=new URL(input)
    if(url.origin===caller){
      assert.match(url.pathname,/^\/[a-z_.-]+\.json$/)
      return new Response(readFileSync(root+url.pathname.slice(1)),{headers:{'Content-Type':'application/json'}})
    }
    assert.equal(url.href,'https://api.otari.ai/api/v1/chat/completions')
    const {tools,messages}=JSON.parse(init.body)
    const names=tools.map((tool:any)=>tool.function.name)
    const editor=names.includes('website_propose_requirements')
    const outputs=messages.filter((m:any)=>m.role==='tool')
    const next=outputs.length===0?'website_read_snapshot':outputs.length===1?
      (editor?'website_propose_requirements':'requirements_editor'):null
    const args=next==='requirements_editor'?{request:question}:next==='website_propose_requirements'?desired:{}
    if(next){assert.ok(names.includes(next));calls.push(next)}
    if(editor)assert.ok(!names.some((name:string)=>name.endsWith('_network')))
    const delta=next?{tool_calls:[{index:0,id:'local'+calls.length,function:{name:next,arguments:JSON.stringify(args)}}]}:{content:'Proposal awaiting review'}
    const chunk={model:'scripted',choices:[{index:0,delta,finish_reason:next?'tool_calls':'stop'}]}
    return new Response('data: '+JSON.stringify(chunk)+'\n\ndata: [DONE]\n\n',{headers:{'Content-Type':'text/event-stream'}})
  }
  const engine=new Engine({originUrl:caller,byokKey:'local-only-test-marker',modelOverride:'scripted'})
  const result=await engine.runTurn(question)
  assert.equal(result.text,'Proposal awaiting review')
  assert.deepEqual(calls,['website_read_snapshot','requirements_editor','website_read_snapshot','website_propose_requirements'])
  assert.deepEqual(pending,[desired])
  assert.equal(draft.budget,8000)
})
