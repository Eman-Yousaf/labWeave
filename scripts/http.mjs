import {readFile} from 'node:fs/promises'
import {extname,resolve} from 'node:path'
const mime={'.mjs':'text/javascript','.js':'text/javascript','.json':'application/json','.css':'text/css','.html':'text/html','.wasm':'application/wasm','.svg':'image/svg+xml'}
export function handler(port){
 const root=resolve('dist',String(port))
 return async(req,res)=>{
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
 }
}
