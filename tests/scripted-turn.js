// Runs only via CDP in a clean browser test. Only the model response is scripted.
// Browser loads the real coordinator, manifests, provider frame and action bridge.
export async function scriptedTurn(decision,marker,index=0){
 const {Engine}=await import('/runtime/engine.js')
 const original=window.fetch
 const name=['Forma','Relay','Vector'][index],network=name.toLowerCase()+'_network'
 const question='Ask '+name+' about availability.'
 let prompts=0,consented=false,seenOffer=false,denied=false
 const peer=(await (await fetch('/agent-manifest.json')).json()).allowed_peers[index]
 window.fetch=async function(input,init={}){
  const url=new URL(typeof input==='string'?input:input.url,location.href)
  if(url.origin===location.origin||url.origin===peer){
   if(url.origin===peer&&!consented)throw Error('Peer before consent')
   if(new Headers(init.headers).has('authorization')||JSON.stringify(init).includes(marker))throw Error('Invalid credential destination')
   return original.call(window,input,init)
  }
  if(url.href!=='https://api.otari.ai/api/v1/chat/completions')throw Error('Unexpected model route')
  const {messages,tools}=JSON.parse(init.body)
  const primary=tools.some(t=>t.function.name===network)
  const outputs=messages.filter(m=>m.role==='tool')
  if(!primary&&outputs.some(o=>o.content.includes(name+'-01')&&o.content.includes(['3500','1500','3000'][index])))seenOffer=true
  if(primary&&outputs.some(o=>/declined/i.test(o.content)))denied=true
  const next=!outputs.length?'website_read_snapshot':primary&&outputs.length===1?network:null
  const args=next===network?{request:question}:{}
  const delta=next?{tool_calls:[{index:0,id:'scripted'+outputs.length,function:{name:next,arguments:JSON.stringify(args)}}]}:{content:'Scripted turn complete'}
  const chunk={model:'scripted',choices:[{index:0,delta,finish_reason:next?'tool_calls':'stop'}]}
  return new Response('data: '+JSON.stringify(chunk)+'\n\ndata: [DONE]\n\n',{headers:{'Content-Type':'text/event-stream'}})
 }
 try{
  const engine=new Engine({originUrl:location.origin,byokKey:marker,modelOverride:'scripted'})
  const {observeReads}=await import('/site.js');observeReads(engine)
  engine.onConsent=async info=>{
   if(info.peerOrigin!==new URL(peer).host)throw Error('Unexpected peer')
   prompts++
   consented=decision==='allow'
   return decision
  }
  const turn=await engine.runTurn(question)
  return {prompts,seenOffer,denied,completed:turn.text==='Scripted turn complete'}
 }finally{window.fetch=original}
}
