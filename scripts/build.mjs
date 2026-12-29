import {stripTypeScriptTypes} from 'node:module'
import {readFileSync,writeFileSync,mkdirSync,cpSync,rmSync} from 'node:fs'
import {resolve} from 'node:path'
import {spawnSync} from 'node:child_process'
import {offerSchema,requirementsSchema,certificateSchema} from '../engine/index.ts'
import '../agent/build.mjs'
const read=p=>readFileSync(p,'utf8'), origins=process.env.ORIGINS?.split(',')||Array.from({length:5},(_,i)=>'http://localhost:'+(8100+i))
if(origins.length!==5)throw Error('Specify exactly five origins')
const stats=JSON.parse(read('benchmarks/results.json'))
const metrics={...stats.summary,worse:stats.rows.filter(r=>r.gap>0).length}
const css=read('web/style.css')
const head='<meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>LabWeave · Research testbed</title>'
rmSync('dist',{force:true,recursive:true})
for(const [i,origin] of origins.entries()){
 const dir='dist/'+(8100+i)
 cpSync('agent/dist/'+(8100+i),dir,{recursive:true})
 const put=(p,data)=>writeFileSync(dir+'/'+p,data)
 const globals='const SITE='+i+', ORIGINS='+JSON.stringify(origins)+', METRICS='+JSON.stringify(metrics)+', GUIDE='+JSON.stringify(read('SDK.md'))+';'
 const entry=i?'provider.js':'main.js'
 const html='<!doctype html><html lang=en><head>'+head+'<style>'+css+'</style></head><body><header><b><i></i>LabWeave</b>'+(i?'Provider testbed':'<nav><a href="#providers">Providers</a><a href="#evidence">Evidence</a><a href="#research">Research</a><a href="#developer">SDK</a><a href="#assistant">Assistant</a></nav>')+'</header><main>'+(i?'':read('web/workspace.html'))+'</main><section id="assistant"></section>'
 const sources={}
 for(const name of ['contracts','verifier','index'])sources[name+'.js']=stripTypeScriptTypes(read('engine/'+name+'.ts')).replaceAll(".ts'",".js'")
 for(const name of ['catalog.js','plan.js',entry])sources[name]=globals+read('web/'+name).replace('../engine/index.ts','./index.js')
 for(const [name,js] of Object.entries(sources)){
  const check=spawnSync(process.execPath,['--input-type=module','--check'],{input:js})
  if(check.status)throw Error(check.stderr.toString())
  put(name,js)
 }
 put('index.html',html+'<script type=module src="/'+entry+'"></script><script type=module src="/site.js"></script></body></html>')
 if(i)put('read.html',head+'<script type=module src="/provider.js"></script>')
 put('_headers','/*\n  Access-Control-Allow-Origin: *\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n')
 if(!i){
  for(const [key,v] of Object.entries({offerSchema,requirementsSchema,certificateSchema}))put(key+'.json',JSON.stringify(v,null,2))
  const urls={}
  for(const [name,js] of Object.entries(sources)){
   const code=js.replace(/from '\.\/(\w+\.js)'/g,(_,dep)=>"from '"+urls[dep]+"'")
   urls[name]='data:text/javascript;base64,'+Buffer.from(code).toString('base64')
  }
  writeFileSync('dist/offline.html',html.replace('PROJECT 01','OFFLINE SAMPLES').replace('<section id="assistant"></section>','<section id="assistant">Offline testbed · no agent runtime or remote providers</section>')+'<script type=module src="'+urls[entry]+'"></script></body></html>')
 }
}
