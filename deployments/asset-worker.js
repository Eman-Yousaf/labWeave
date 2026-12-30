/**
 * Static-only Worker wrapper. Agent networks and browser actions are static assets.
 * Browser runtimes execute every network in the visitor's tab.
 */
export default {
  async fetch(request, env) {
    if (request.method !== 'GET' && request.method !== 'HEAD' && request.method !== 'OPTIONS') {
      return new Response('Method not allowed', {
        status: 405,
        headers: { 'Allow': 'GET, HEAD, OPTIONS', 'Access-Control-Allow-Origin': '*' },
      })
    }
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
          'Access-Control-Max-Age': '600',
          'X-Content-Type-Options': 'nosniff',
          'Referrer-Policy': 'no-referrer',
        },
      })
    }
    const url = new URL(request.url)
    if (url.pathname.endsWith("/")) url.pathname += "index.html"
    const asset = await env.ASSETS.fetch(new Request(url, request))
    const headers = new Headers(asset.headers)
    headers.set('Access-Control-Allow-Origin', '*')
    headers.set('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS')
    headers.set('X-Content-Type-Options', 'nosniff')
    headers.set('Referrer-Policy', 'no-referrer')
    headers.delete('Set-Cookie')
    return new Response(asset.body, { status: asset.status, statusText: asset.statusText, headers })
  },
}
