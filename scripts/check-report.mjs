// Export only official finding codes and outcomes. Never copy transcripts,
// credentials, arbitrary URLs, prompts, diagnostics or model replies.
import {readFileSync} from 'node:fs'
import {revision,origins} from './upstream.mjs'
import assert from 'node:assert/strict'

const log=readFileSync(process.argv[2],'utf8')
const sections=log.split(/^Checking https?:\/\//m).slice(1)
assert.equal(sections.length,5,'Need one complete npm run conformance log')
const reports=sections.map((section,i)=>{
 const url=new URL(origins[i])
 assert.equal(url.protocol,'https:')
 assert.equal(url.origin,origins[i])
 assert.equal(section.split('\n')[0].trim(),url.host)
 const findings={}
 for(const [,outcome,id] of section.matchAll(/^(PASS|INFO|WARN|FAIL)\s+([A-Z]\d+)\s/gm)){
  assert.ok(!Object.hasOwn(findings,id),'Repeated finding')
  findings[id]=outcome
 }
 const verdict=section.match(/^Result: (PASS|FAIL)\./m)?.[1]
 assert.ok(verdict&&findings.S1&&findings.P6,'Incomplete official result')
 return {origin:url.origin,findings,verdict,liveRequestSkipped:section.includes('The check skipped the real model request')}
})
console.log(JSON.stringify({revision,command:'node conformance/check_site.mjs <origin>/',reports},null,2))
