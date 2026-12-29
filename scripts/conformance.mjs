import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
import {readFileSync} from 'node:fs'
import {requireUpstream,origins} from './upstream.mjs'
const root=requireUpstream()
let failed=false
for(const [i,url] of origins.entries()){
 const local=url.startsWith('http://localhost:')
 if(!local&&new URL(url).protocol!=='https:')throw Error('Use HTTPS in production')
 const manifest=JSON.parse(readFileSync('dist/'+(8100+i)+'/agent-manifest.json','utf8'))
 if(!manifest.deployment.self_contained_runtime)throw Error('Build with upstream first')
 console.log('Checking '+url)
 try{
  execFileSync(process.execPath,[resolve(root,'conformance/check_site.mjs'),url+'/',...(local?['--local-site']:[])],{stdio:'inherit',cwd:root})
 }catch{failed=true}
}
if(failed)process.exitCode=1
