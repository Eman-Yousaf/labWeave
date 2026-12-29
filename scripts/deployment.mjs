import {origins,requireUpstream,revision} from './upstream.mjs'
import {readFileSync,existsSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
requireUpstream()
if(!origins.every(origin=>new URL(origin).protocol==='https:'))throw Error('Set ORIGINS to five approved HTTPS origins before building for publication.')
await import('./build.mjs')
await import('./static-review.mjs')
if(process.exitCode)throw Error('File checks failed')
const targets=origins.map((origin,index)=>{
 const directory='dist/'+(8100+index)
 const manifest=JSON.parse(readFileSync(directory+'/agent-manifest.json','utf8'))
 assert.ok(manifest.deployment.self_contained_runtime)
 assert.deepEqual(manifest.allowed_peers,index?[]:origins.slice(1))
 for(const file of ['index.html','_headers','runtime/index.js','runtime/LICENSE.txt','bridge/action-bridge.html','links.json','site-actions.js','agent-manifest.json'])assert.ok(existsSync(directory+'/'+file))
 return {directory,origin,network:manifest.networks[0].name}
})
writeFileSync('dist/targets.json',JSON.stringify({revision,targets},null,2))
console.table(targets)
console.log('Static directories are ready for independent upload. No deployment has occurred.')
