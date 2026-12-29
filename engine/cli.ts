import {readFileSync,statSync} from 'node:fs'
import {checkCertificate} from './verifier.ts'

try {
  const path=process.argv[2]
  if(!path || !statSync(path).isFile() || statSync(path).size>500000)
    throw Error('Supply a JSON certificate file up to 500000 bytes')
  const result=await checkCertificate(JSON.parse(readFileSync(path,'utf8')))
  console.log(JSON.stringify(result,null,2))
  if(!result.fresh) process.exitCode=2
} catch (err) {
  console.error('Certificate rejected:',String(err))
  process.exitCode=1
}
