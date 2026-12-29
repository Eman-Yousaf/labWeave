import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
const root=resolve(import.meta.dirname,'dist')
for(let i=8100;i<=8104;i++){
  const folder=root+'/'+i+'/'
  const read=f=>JSON.parse(readFileSync(folder+f))
  const m=read('agent-manifest.json')
  const [{front_man,hocon,name}]=m.networks
  const {tools}=read(hocon)
  assert.ok(Object.hasOwn(read('links.json').networks,name))
  const front=tools.find(t=>t.name===front_man)
  assert.deepEqual(front.tools.filter(t=>/^http/.test(t)).map(t=>new URL(t).origin),m.allowed_peers)
  const actions=[]
  const {registerActions}=await import(folder+'site-actions.js')
  registerActions({register:a=>actions.push(a)})
  assert.deepEqual(actions.map(a=>a.name),m.actions.agentTools)
  for(const action of actions) assert.ok(tools.some(t=>t.tools?.includes('website_'+action.name)))
  if(i===8100){
    assert.ok(front.tools.includes('requirements_editor'))
    assert.ok(!front.tools.includes('website_propose_requirements'))
    assert.deepEqual(tools.find(t=>t.name==='requirements_editor').tools,['website_read_snapshot','website_propose_requirements'])
  }
  globalThis.window={labweaveRead:()=>({version:i})}
  assert.deepEqual(actions[0].execute(),{version:i})
}
console.log('Local agent metadata and read action wiring OK (not conformance)')
