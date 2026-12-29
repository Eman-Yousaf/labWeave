import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname,resolve} from 'node:path'
const mime={'.js':'text/javascript','.json':'application/json','.css':'text/css','.html':'text/html','.wasm':'application/wasm','.svg':'image/svg+xml'}
for(let port=8100;port<=8104;port++){
 const root=resolve('dist',String(port))
 createServer(async(req,res)=>{
  res.setHeader('Access-Control-Allow-Origin','*')
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Referrer-Policy','no-referrer')
  try{
   const path=new URL(req.url,'http://localhost').pathname
   const file=resolve(root,'.'+path+(path.endsWith('/')?'index.html':''))
   if(!file.startsWith(root+'/'))throw Error()
   const body=await readFile(file)
   res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream')
   res.end(body)
  }catch{res.writeHead(404).end()}
 }).listen(port,'localhost',()=>console.log('http://localhost:'+port))
}
