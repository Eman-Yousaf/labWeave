#!/usr/bin/env bash
# Deploy five static Workers on Cloudflare's free Workers plan. This script never
# changes account billing, plan, payment, or usage settings. Run from project root.
set -Eeuo pipefail
umask 077
ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
UPSTREAM="${AGENTIC_WEB:-$HOME/.codex-run/upstream-agentic-web}"
if [[ ! -f "$UPSTREAM/conformance/check_site.mjs" ]]; then
  printf 'Pinned official checkout missing at %s\n' "$UPSTREAM" >&2
  printf 'Set AGENTIC_WEB to the checkout at commit %s\n' "$(cat upstream.lock)" >&2
  exit 1
fi
AGENTIC_WEB="$UPSTREAM" node -e "import('./scripts/upstream.mjs').then(m=>m.requireUpstream())"
if [[ -n "${CLOUDFLARE_ACCOUNT_ID:-}" ]]; then
  echo 'CLOUDFLARE_ACCOUNT_ID is intentionally unused. Select an account through Wrangler authentication.'
fi

WRANGLER="${WRANGLER_BIN:-}"
if [[ -z "$WRANGLER" ]] && command -v wrangler >/dev/null 2>&1; then
  WRANGLER="$(command -v wrangler)"
fi
if [[ -z "$WRANGLER" ]]; then
  CACHED="$(find "$HOME/.npm/_npx" -path '*/node_modules/.bin/wrangler' -type l -print -quit 2>/dev/null || true)"
  if [[ -n "$CACHED" ]]; then WRANGLER="$CACHED"; fi
fi
if [[ -z "$WRANGLER" ]]; then
  echo 'Wrangler is unavailable. Install it locally with npm install --save-dev wrangler@4, then rerun.' >&2
  exit 1
fi

mkdir -p .codex-run deployments/workers
# Keep Wrangler diagnostics writable in the project sandbox. Wrangler sanitizes its logs by default.
export WRANGLER_LOG_PATH="$ROOT/.codex-run/wrangler.log"
LOG="$ROOT/.codex-run/cloudflare-deploy.log"
SUFFIX="${LABWEAVE_DEPLOY_SUFFIX:-$(date -u +%y%m%d)-$(od -An -N3 -tx1 /dev/urandom | tr -d ' \n')}"
if [[ ! "$SUFFIX" =~ ^[a-z0-9-]{1,24}$ ]]; then echo 'LABWEAVE_DEPLOY_SUFFIX must contain 1–24 lowercase letters, digits or hyphens.' >&2; exit 1; fi
SLUGS=(workspace forma relay vector flux)
NAMES=()
for slug in "${SLUGS[@]}"; do NAMES+=("labweave-${slug}-${SUFFIX}"); done

run_wrangler() {
  # Wrangler is intentionally run as the authenticated terminal user. Its output is
  # captured for URL extraction. No auth config or token is read by this script.
  "$WRANGLER" "$@"
}

# Verify the user's existing Wrangler login without printing account identity.
AUTH_OUT="$(run_wrangler whoami 2>&1)" || {
  printf '%s\n' "$AUTH_OUT" | sed -E 's/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/[email redacted]/g; s/([Aa]ccount [Ii][Dd])[^[:space:]]*/\1 [redacted]/g; s/(Bearer )[A-Za-z0-9._-]+/\1[redacted]/g' >&2
  echo 'Wrangler could not verify the existing session because the Cloudflare API request failed. This does not establish that login is invalid. Rerun from the authenticated Ubuntu terminal with network access; do not expose or copy OAuth credentials.' >&2
  exit 1
}
echo 'Wrangler authentication check passed. Account identifiers suppressed.'

# Workers Static Assets requires a Worker entry point when middleware adds CORS.
# Each worker serves only its own generated directory through the ASSETS binding.
write_configs() {
  local i=0 name
  for name in "${NAMES[@]}"; do
    mkdir -p "deployments/workers/$name"
    cat > "deployments/workers/$name/wrangler.jsonc" <<JSON
{
  "name": "$name",
  "main": "../../asset-worker.js",
  "compatibility_date": "2026-12-30",
  "workers_dev": true,
  "assets": {
    "directory": "../../../dist/$((8100+i))",
    "binding": "ASSETS",
    "html_handling": "none",
    "run_worker_first": true
  }
}
JSON
    ((i+=1))
  done
}
write_configs

# Workers.dev exposes a deployment URL in Wrangler output. Bootstrap only the
# workspace, derive this account's subdomain, then rebuild all peer links precisely.
BOOT_ORIGINS="https://${NAMES[0]}.invalid,https://${NAMES[1]}.invalid,https://${NAMES[2]}.invalid,https://${NAMES[3]}.invalid,https://${NAMES[4]}.invalid"
echo 'Building bootstrap static assets against temporary origins.'
ORIGINS="$BOOT_ORIGINS" AGENTIC_WEB="$UPSTREAM" npm run build
BOOT_OUT="$(run_wrangler deploy --config "deployments/workers/${NAMES[0]}/wrangler.jsonc" 2>&1)" || {
  printf '%s\n' "$BOOT_OUT" | sed -E 's/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/[email redacted]/g; s/(Bearer )[A-Za-z0-9._-]+/\1[redacted]/g' | tee -a "$LOG" >&2
  echo 'Bootstrap deployment failed. No final sites were published.' >&2
  exit 1
}
printf '%s\n' "$BOOT_OUT" >> "$LOG"
BOOT_URL="$(printf '%s\n' "$BOOT_OUT" | grep -Eo 'https://[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev' | tail -1 || true)"
if [[ -z "$BOOT_URL" ]]; then
  echo 'Wrangler did not report a workers.dev URL. Enable the free workers.dev subdomain in Cloudflare dashboard, then rerun.' >&2
  echo 'The workspace bootstrap Worker may exist but still contains temporary peer URLs.' >&2
  exit 1
fi
WORKERS_SUBDOMAIN="${BOOT_URL#https://${NAMES[0]}.}"
ORIGINS=""
for name in "${NAMES[@]}"; do
  origin="https://${name}.${WORKERS_SUBDOMAIN}"
  if [[ -n "$ORIGINS" ]]; then ORIGINS+=","; fi
  ORIGINS+="$origin"
done

printf 'Building final network definitions for five workers.dev origins.\n'
ORIGINS="$ORIGINS" AGENTIC_WEB="$UPSTREAM" npm run package:sites

# Deploy provider workers before the coordinator so all delegated network artifacts
# are live when the coordinator starts receiving traffic.
for i in 1 2 3 4 0; do
  name="${NAMES[$i]}"
  echo "Deploying $name on Workers Static Assets (free Workers plan)."
  run_wrangler deploy --config "deployments/workers/$name/wrangler.jsonc" 2>&1 | tee -a "$LOG"
done

printf '\nDeployed origins\n%s\n' "${ORIGINS//,/$'\n'}"
printf '%s\n' "$ORIGINS" > .codex-run/live-origins.txt

AGENTIC_WEB="$UPSTREAM" bash scripts/verify-live.sh | tee -a "$LOG"
