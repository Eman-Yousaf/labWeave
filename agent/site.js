const host = document.querySelector('#assistant')
host.innerHTML = `<h2>Research assistant</h2>
<p>Messages and page data go to your chosen model provider. Peer questions require consent. Always allow lasts until reload. Review drafts and verify any suggestion in the planner.</p>
<p role="status" id="assistant-status">Loading model settings…</p>
<div id="agent-app">
  <div data-ns-slot="header"></div>
  <div data-ns-slot="chat"></div>
  <div data-ns-slot="agents"></div>
  <div data-ns-slot="settings"></div>
</div>`
const line = host.querySelector('#assistant-status')
try {
  const { boot } = await import('./runtime/index.js')
  await boot('#agent-app', {
    originUrl:new URL('./',import.meta.url).href,
    sandboxWorkerUrl:new URL('./runtime/sandbox-worker.js',import.meta.url).href
  })
  line.textContent = 'Configure your key in AI model settings to ask about this page.'
} catch {
  line.textContent = 'Assistant unavailable. You can still use the testbed directly.'
}
