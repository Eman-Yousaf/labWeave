# Cloudflare Workers Static Assets

Run `scripts/deploy.sh` from the project root in the Ubuntu terminal where Wrangler is already authenticated. It uses the pinned agentic-web checkout and cached or installed Wrangler CLI. It does not inspect authentication files, print account identity, ask for a paid plan, or change billing settings.

The script generates five uniquely named Workers with `workers_dev: true`, an `ASSETS` binding and one shared static-only Worker wrapper. The wrapper adds wildcard CORS response headers required by cross-origin browser network and bridge reads. It serves generated static files only. Agent networks continue to execute in the visitor's browser through the reference runtime.

Wrangler's first workspace deployment reveals the account's workers.dev subdomain. The script uses it to rebuild peer links with exact HTTPS origins, packages all five directories, deploys providers before the workspace, checks deployed manifests and CORS, runs the real browser delegation suite with scripted inference, then runs the official checker once per site. Without a configured workers.dev subdomain, deployment stops with dashboard setup instructions.

Build and runtime logs stay in the ignored `.codex-run` directory. The deploy suffix defaults to the UTC date plus random bytes. Set `LABWEAVE_DEPLOY_SUFFIX` only when deliberately updating an existing five Worker deployment. `WRANGLER_BIN` can select a CLI executable if the cached binary is not on PATH. `AGENTIC_WEB` can select the pinned upstream checkout.

Workers Free has request and CPU limits. This deployment creates no D1, KV, R2, Durable Objects, queues, paid add-ons or custom domains. The testbed's browser-local catalogs remain local to each visitor and provider origin.

After Wrangler reports all five URLs, retry HTTPS, CORS, Chrome and official checks without another deployment using `bash scripts/verify-live.sh`. It reads the generated `.codex-run/live-origins.txt`. If a localhost build has replaced dist, first restore the public build with `ORIGINS="$(cat .codex-run/live-origins.txt)" npm run package:sites`.
