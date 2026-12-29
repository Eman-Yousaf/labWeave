import {createServer} from 'node:http'
import {handler} from './http.mjs'
import {origins} from './upstream.mjs'
if(origins.some((origin,i)=>origin!=='http://localhost:'+(8100+i)))
 throw Error('Local server needs the default localhost ORIGINS. Deploy custom static builds on their own HTTPS hosts.')
for(let port=8100;port<=8104;port++){
 const server=createServer(handler(port))
 server.on('error',error=>{
  console.error('Cannot listen on localhost:'+port+' · '+error.message)
  process.exit(1)
 })
 server.listen(port,'localhost',()=>console.log('http://localhost:'+port))
}
