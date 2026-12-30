# Hosting the five sites

## Build for your own origins

Use the [pinned runtime](../docs/runtime.md). Set `ORIGINS` to five distinct HTTPS origins in workspace, Forma, Relay, Vector and Flux order, separated by commas without paths or trailing slashes. Run `npm run package:sites`. This builds the sites, checks their files and writes the origin-to-directory mapping to `dist/targets.json`.

Serve each listed directory at the root of its own origin. Keep the exact bridge paths, including the HTML filename. Serve JavaScript modules with the correct MIME type, allow cross-origin reads of public assets and allow the workspace to frame the provider bridges and editors. Preserve license files, notices and the `.well-known` directory. Publish the providers before the workspace.

## Update the existing Cloudflare deployment

The maintainer script targets the five existing Workers under `labweave.workers.dev` with suffix `261230-bfa311`. Use Wrangler 4 from `WRANGLER_BIN`, the project’s `node_modules/.bin`, or `PATH`, in that order. With Wrangler authenticated to the project account, run `bash scripts/deploy.sh` from the repository root. The script builds with the final HTTPS origins, deploys the four providers first and checks each reported URL before continuing.

The [Worker](asset-worker.js) serves static assets with CORS headers. Agent networks run in the visitor's browser. The deployment provisions no database, shared catalog storage or paid add-ons. Request and CPU limits still apply.

## Verify without publishing

See the [public checks](../docs/validation.md#repeat-public-checks-without-deployment) for a fresh checkout. After a deployment, `bash scripts/verify-live.sh` can reuse the saved origins from `.codex-run/live-origins.txt`. If a local build replaced `dist/`, first restore the public build with `ORIGINS="$(cat .codex-run/live-origins.txt)" npm run package:sites`.

The **Public browser interoperability** workflow runs Chrome with scripted inference against the existing public sites. Its `public-browser` artifact contains screenshots. For local QUIC diagnostics, set `LABWEAVE_HTTP2=1` when running the browser suite.

To extract finding codes from a completed five-site `npm run conformance` log, export the matching `ORIGINS` and run `node scripts/check-report.mjs path/to/log`. Keep full transcripts and Wrangler logs private.
