#!/usr/bin/env bash
set -Eeuo pipefail
cd "$(dirname -- "${BASH_SOURCE[0]}")/.."
umask 077
UPSTREAM="$(node --input-type=module -e "import {requireUpstream} from './scripts/upstream.mjs'; console.log(requireUpstream())")"
mkdir -p .codex-run
ORIGINS="${ORIGINS:-$(cat .codex-run/live-origins.txt)}"
if [[ ! "$ORIGINS" =~ ^https://[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev(,https://[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev){4}$ ]]; then
  echo 'Expected five workers.dev origins from deploy.sh' >&2
  exit 1
fi
# Verify that assets, network JSON and wildcard CORS are live before running the
# real browser integration and official checker. No credentials are passed.
IFS=',' read -r -a LIVE <<< "$ORIGINS"
for i in 0 1 2 3 4; do
  base="${LIVE[$i]}"
  echo "Checking static assets and CORS at $base"
  node --input-type=module - "$base" "$i" <<'JS'
import {writeFileSync} from 'node:fs'
const [, ,base,index]=process.argv
for(let attempt=1;;attempt++){
  try{
    const response=await fetch(base+'/agent-manifest.json',{redirect:'error',signal:AbortSignal.timeout(10000)})
    if(!response.ok||response.headers.get('access-control-allow-origin')!=='*') throw Error('Manifest HTTP or CORS failure '+response.status)
    const manifest=await response.json()
    if(manifest.networks?.length!==1||!manifest.deployment?.self_contained_runtime)throw Error('Invalid manifest')
    writeFileSync('.codex-run/manifest-'+index+'.json',JSON.stringify(manifest,null,2))
    break
  }catch(error){
    if(attempt===10)throw error
    await new Promise(resolve=>setTimeout(resolve,3000))
  }
}
JS
done

# Browser suite exercises actual peer network loading/delegation with scripted inference.
echo 'Running browser cross-origin delegation suite.'
status=0
ORIGINS="$ORIGINS" AGENTIC_WEB="$UPSTREAM" npm run browser || status=1
# Full checker uses its scripted browser turns and skips only the optional real model
# request when CONFORMANCE_OTARI_API_KEY is not set. Never invent credentials.
echo 'Running the official checker for each deployed site.'
ORIGINS="$ORIGINS" AGENTIC_WEB="$UPSTREAM" npm run conformance || status=1
if ((status)); then echo "Public verification failed" >&2; exit 1; fi
printf '\nPublic verification completed.\n'
