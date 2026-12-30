const host = document.querySelector('#assistant')
host.innerHTML = `<link rel="stylesheet" href="/assistant.css"><h2>Research assistant</h2>
<p>Your model provider receives messages and facts read from this page. Check each peer request before allowing it. Always allow lasts until reload. Replies are advisory. Confirm requirements in the planner to check feasibility.</p>
<p role="status" id="assistant-status">Loading model settings…</p>
<div id="agent-app">
  <div data-ns-slot="header"></div>
  <div class="assistant-panels">
  <div data-ns-slot="chat"></div>
  <div data-ns-slot="agents"></div>
  </div>
  <div data-ns-slot="settings"></div>
</div>`
if(window.labweavePropose){
 const review=document.createElement('a')
 review.href='#proposal'
 review.textContent='Review pending draft ↑'
 review.hidden=true
 host.insertBefore(review,host.querySelector('#agent-app'))
 const proposal=document.querySelector('#proposal')
 new MutationObserver(()=>{review.hidden=proposal.hidden}).observe(proposal,{attributes:true,attributeFilter:['hidden']})
}
if(window.labweaveReceipt){const tip=document.createElement('p');tip.textContent='Try “Draft a supervised Optical scan under $80 by 14:00 UTC tomorrow with 30 minutes transfer.” Review the draft, then ask for unfiltered offers from Forma, Relay and Vector. Confirm their reads in Requirements.';host.querySelector('h2').after(tip)}
const line = host.querySelector('#assistant-status')
try {
  const { boot } = await import('./runtime/index.js')
  const {engine}=await boot('#agent-app', {
    originUrl:new URL('./',import.meta.url).href,
    sandboxWorkerUrl:new URL('./runtime/sandbox-worker.js',import.meta.url).href
  })
  if(window.labweaveReceipt)observeReads(engine)
  line.textContent = 'Use AI model settings to manage your key. Never paste a key into chat.'
} catch {
  line.textContent = 'Assistant unavailable. You can still use the testbed directly.'
}

// Observe only the completed bridge action on this engine instance. No model
// text, prompts, credentials or local action arguments enter the receipt cache.
export function observeReads(engine){
 const registry=engine.actions
 const register=registry.register.bind(registry)
 registry.register=(scope,definition,execute)=>{
  if(!execute||definition.name!=='read_snapshot'||definition.effect!=='read'||definition.availability!=='bridge')
   return register(scope,definition,execute)
  return register(scope,definition,async(args,context)=>{
   const result=await execute(args,context)
   if(result?.ok===true&&!args?.filter)window.labweaveReceipt?.(scope.base,result.offers)
   return result
  })
 }
}
