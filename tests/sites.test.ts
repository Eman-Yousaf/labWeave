import {spawnSync} from 'node:child_process'
import {handler} from '../scripts/http.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
for(let port=8100;port<=8104;port++)test('static responses on '+port+' without TCP',async()=>{
 async function get(url:string){
  const headers:Record<string,string>={}
  let text='',status=200
  await handler(port)({url},{
   setHeader:(key:string,v:string)=>headers[key]=v,
   end:(data:Buffer)=>text=data.toString(),
   writeHead:(code:number)=>{status=code;return {end(){}}}
  })
  assert.equal(status,200,url)
  assert.equal(headers['Access-Control-Allow-Origin'],'*')
  return text
 }
 const root=await get('/')
 assert.match(root,/id="assistant"/)
 const manifest=JSON.parse(await get('/agent-manifest.json'))
 await get('/links.json')
 await get('/'+manifest.networks[0].hocon)
 await get('/site-actions.js')
 await get('/site.js')
 if(port!==8100){
  await get('/read.html')
  await get('/provider.js')
 }else{
  await get('/main.js')
  await get('/index.js')
 }
})

test('build and browser scripts reject ambiguous or insecure site origins',()=>{
 const sites=Array.from({length:5},(_,i)=>'https://site'+i+'.example')
 function load(config:string[]){
  return spawnSync(process.execPath,['scripts/upstream.mjs'],{
   env:{...process.env,ORIGINS:config.join(',')},encoding:'utf8'
  })
 }
 assert.equal(load(sites).status,0)
 assert.equal(load(sites.slice(1)).status,1)
 for(const value of [sites[1],sites[0]+'/path','http://remote.example','https://user@site.example']){
  assert.equal(load([value,...sites.slice(1)]).status,1)
 }
})
