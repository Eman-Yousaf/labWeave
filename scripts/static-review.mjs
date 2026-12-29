// Exercise upstream file rules against static handler responses. No HTTP or browser.
import {mkdirSync,writeFileSync} from 'node:fs'
import {handler} from './http.mjs'
import {requireUpstream,origins,revision} from './upstream.mjs'
import {pathToFileURL} from 'node:url'
const {SiteCheck}=await import(pathToFileURL(requireUpstream()+'/conformance/site_check.mjs'))
async function siteResponse(input){
 const url=new URL(input)
 const site=origins.indexOf(url.origin)
 if(site<0)throw Error('Unexpected origin in local file review')
 const headers=new Headers()
 let response
 await handler(8100+site)({url:url.pathname},{
  setHeader:(k,v)=>headers.set(k,v),
  end:body=>response=new Response(body,{headers}),
  writeHead:status=>({end:()=>response=new Response(null,{headers,status})})
 })
 return response
}
const reports=[]
for(const origin of origins){
 const report=await new SiteCheck(origin+'/',{fetch:siteResponse,localHttp:true}).run()
 console.log(origin+' file rules, local response fixtures: '+report.result())
 reports.push({fileResult:report.result(),officialReport:report.toJson()})
 for(const item of report.findings)if(!['pass','info'].includes(item.status))console.log(item.check,item.status,item.message)
 if(!['PASS','REVIEW'].includes(report.result()))process.exitCode=1
}
mkdirSync('.codex-run',{recursive:true})
writeFileSync('.codex-run/site-files.json',JSON.stringify({revision,mode:'File rules only, local response fixtures',reports},null,2))
