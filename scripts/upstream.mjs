import {existsSync,readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
import {homedir} from 'node:os'

export const revision=readFileSync(new URL('../upstream.lock',import.meta.url),'utf8').trim()
export const origins=process.env.ORIGINS?.split(',')??Array.from({length:5},(_,i)=>'http://localhost:'+(8100+i))
if(origins.length!==5 || new Set(origins).size!==5)throw Error('Specify five distinct site origins')
for (const origin of origins) {
  const url = new URL(origin)
  if (origin !== url.origin || !(url.protocol==='https:' || (url.protocol==='http:' && ['localhost','127.0.0.1','[::1]'].includes(url.hostname)))) throw Error('Invalid origin')
}
const configured=process.env.AGENTIC_WEB
const candidates=configured?[resolve(configured)]:[
 resolve('.cache/agentic-web'),resolve('../agentic-web'),resolve(homedir(),'.codex-run/upstream-agentic-web')
]
export const upstream=process.env.LABWEAVE_OFFLINE==='1'?null:candidates.find(dir=>existsSync(dir+'/conformance/check_site.mjs'))
export function requireUpstream(){
 if(!upstream)throw Error('Set AGENTIC_WEB to the reviewed checkout at '+revision+'. See docs/runtime.md.')
 const head=execFileSync('git',['-C',upstream,'rev-parse','HEAD'],{encoding:'utf8',stdio:['ignore','pipe','inherit']}).trim()
 if(head!==revision)throw Error('Expected agentic-web '+revision+', found '+head+'. Review upstream and update upstream.lock intentionally.')
 if(execFileSync('git',['-C',upstream,'status','--porcelain','--','skills/agentify-website','conformance'],{encoding:'utf8',stdio:['ignore','pipe','inherit']}).trim())
  throw Error('Use an unmodified upstream skill and checker.')
 return upstream
}
