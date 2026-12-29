// This module is loaded only by the reference build, after one explicit approval.
import {ActionBridgeClient, sameOriginAsset} from './runtime/action-transport.js'
import {RemoteRegistry} from './runtime/remote.js'

async function json(url,signal){
 const response=await fetch(url,{signal,credentials:'omit',redirect:'error',cache:'no-store'})
 if(!response.ok||!response.body)throw Error('Unavailable network metadata')
 const reader=response.body.getReader()
 const chunks=[]
 let length=0
 try{
  while(true){
   const {value,done}=await reader.read()
   if(done)break
   length+=value.byteLength
   if(length>131072)throw Error('Oversized network metadata')
   chunks.push(value)
  }
  return JSON.parse(await new Blob(chunks).text())
 }finally{await reader.cancel()}
}

async function published(base,signal){
 const manifest=await json(base+'/agent-manifest.json',signal)
 const entry=manifest.networks?.[0]
 if(!entry?.name||!entry.front_man||!entry.hocon)throw Error('Missing network')
 const config=await json(sameOriginAsset(base,entry.hocon),signal)
 const front=config.tools.find(tool=>tool.name===entry.front_man)
 if(!Array.isArray(front?.tools))throw Error('No front agent tools')
 return {manifest,entry,front}
}

export async function readPeer(origin,filter,signal){
 const local=await published(location.origin,signal)
 if(local.manifest.peer_policy?.mode!=='closed'||
    !Array.isArray(local.manifest.allowed_peers)||!local.manifest.allowed_peers.includes(origin)||
    local.manifest.peer_policy.deny_origins?.includes(origin))throw Error('Origin outside peer policy')
 const link=local.front.tools.filter(ref=>typeof ref==='string'&&/^https?:\/\//.test(ref))
  .map(ref=>RemoteRegistry.peerOf(ref,location.origin)).find(peer=>peer.folder===origin)
 if(!link)throw Error('Unlisted peer network')
 const {manifest,entry,front}=await published(origin,signal)
 const actions=manifest.actions
 if(entry.name!==link.name||actions?.version!==1||!actions.agentTools?.includes('read_snapshot')||
    !front.tools.includes('website_read_snapshot')||actions.bridge!=='./bridge/action-bridge.html')
  throw Error('Incompatible catalog network')
 const client=new ActionBridgeClient(sameOriginAsset(origin,actions.bridge),manifest.brand)
 const dispose=()=>client.dispose()
 signal.throwIfAborted()
 signal.addEventListener('abort',dispose,{once:true})
 try{
  await client.connect()
  signal.throwIfAborted()
  const catalog=await client.request('catalog')
  if(!Array.isArray(catalog)||catalog.length>100||
    !catalog.some(item=>item.name==='read_snapshot'&&item.availability==='bridge'&&item.effect==='read'))
   throw Error('No shared catalog read')
  signal.throwIfAborted()
  const result=await client.request('execute',{
   requestId:crypto.randomUUID(),name:'read_snapshot',args:filter?{filter}:{}
  })
  if(result?.ok!==true)throw Error('Provider read failed')
  return result.offers
 }finally{
  signal.removeEventListener('abort',dispose)
  dispose()
 }
}
