#!/usr/bin/env bash
# Local-only. Public builds use separate HTTPS deployment and verification.
set -euo pipefail
if [[ -n "${ORIGINS:-}" || "${LABWEAVE_OFFLINE:-0}" == 1 ]]; then
  echo 'Use the default localhost origins and reference build for local integration.' >&2
  exit 1
fi
mkdir -p .codex-run
node -e "import('./scripts/upstream.mjs').then(m=>m.requireUpstream())"
npm test
npm run review:files
node scripts/serve.mjs >.codex-run/server.log 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
for attempt in {1..60}; do
  if ! kill -0 "$pid" 2>/dev/null; then cat .codex-run/server.log; exit 1; fi
  if [[ $(grep -c '^http://localhost:' .codex-run/server.log || true) == 5 ]]; then break; fi
  sleep 0.25
done
if [[ $(grep -c '^http://localhost:' .codex-run/server.log || true) != 5 ]]; then
  echo 'Failed to start five servers' >&2
  exit 1
fi
result=0
npm run browser || result=1
npm run conformance || result=1
exit "$result"
