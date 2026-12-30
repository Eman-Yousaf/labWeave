# Validation and reproduction

## Public verification on December 30, 2026

All five public manifests passed the HTTP and CORS checks. Chrome completed the cross-origin workflow with scripted inference. The pinned checker produced mixed results across runs. The first repeat saw no workspace model request within the checker’s P1 window and could not resolve the four provider hosts (S1, `EAI_AGAIN`).

On retry, Relay, Vector and Flux passed Stage 1. The workspace and Forma failed P1. An individual workspace retest passed with a P2 warning after three visits without a request. Forma still failed P1 on its individual retest when Chrome reported `net::ERR_TUNNEL_CONNECTION_FAILED` loading the page or a required file. This leaves its public page check unresolved. No real model key was used. The earlier results below describe a separate run.

## Earlier public results

Earlier that day, the [pinned checker](https://github.com/cognizant-ai-labs/agentic-web/tree/b747a436d67a61ba09849e582977e732480575fd/conformance) returned Stage 1 PASS on each HTTPS origin. The [finding codes](conformance.json) include the upstream revision and the result for each check.

| Site | Catalog role | Result |
|---|---|---|
| [Workspace](https://labweave-workspace-261230-bfa311.labweave.workers.dev/) | Coordinator | PASS |
| [Forma](https://labweave-forma-261230-bfa311.labweave.workers.dev/) | Scanner | PASS |
| [Relay](https://labweave-relay-261230-bfa311.labweave.workers.dev/) | Supervision | PASS |
| [Vector](https://labweave-vector-261230-bfa311.labweave.workers.dev/) | Processing | PASS |
| [Flux](https://labweave-flux-261230-bfa311.labweave.workers.dev/) | Alternative processing | PASS |

In that run, all file and runtime checks passed. The page tests used scripted model responses for network execution and grounded actions. The workspace prompted before partner contact and honored refusal. Providers have no partners. The checker's stand-in key went only to the model router. No action was marked irreversible. **Real model acceptance (P2) was skipped** because no Otari key was configured. No live-model benchmark results are available.

A separate [Chrome interoperability suite](https://github.com/Eman-Yousaf/labWeave/actions/runs/52720194152) also passed on the public sites. A repeat run during repository cleanup passed with a fresh browser profile. It used real provider frames and action bridges with scripted inference. It covered keyboard and emulated touch denial, approved reads from three networks, local receipt confirmation, a provider edit, version invalidation, Flux-only budget, transfer and format repairs, certificate download and replay, tamper rejection and a blocked provider. Earlier runs experienced intermittent network timeouts. Mobile emulation does not establish physical device coverage.

## Local validation

On December 30, 2026, the project with Node.js 26.15.1 and the pinned runtime passed all 39 tests, the build, five local file reviews and the Chrome workflow. The offline preview passed 30 tests and skipped nine runtime-dependent tests. The SDK example produced a $79 certificate that the offline CLI accepted. All 256 benchmark rows matched the published data after excluding the two timing fields.

All five local sites received Stage 1 PASS with the expected localhost HTTP warnings. An earlier Vector run reported a P2 warning after three visits without a request. The repeat run skipped live acceptance on all five sites because no key was supplied. Strict type checking of the engine passed with TypeScript 5.9.3.

## Reproduce locally

From the repository root, install the [pinned runtime](runtime.md). Use Node.js 26, Bash and Chrome. Set `CHROME` to an executable path if `google-chrome` is unavailable. Leave ORIGINS and LABWEAVE_OFFLINE unset. Run `npm run integration` with ports 8100–8104 free. The command builds and tests the project, reviews file rules, starts five loopback servers, runs Chrome and invokes the official checker on each site with `--local-site`. Chrome saves captures under `screenshots/`.

The [solver tests](../tests/engine.test.ts) include 1,024 seeded subset and tie comparisons in addition to the [256-task benchmark](../benchmarks/results.md). CI runs `npm run benchmark -- --check` to compare every row and the summary with the published data. Only `fullMs` and `guidedMs` are excluded because they depend on machine load. Run `npm run benchmark` to regenerate the report. The [provider example](../examples/onboard.ts) emits a certificate suitable for independent CLI replay.

## Repeat public checks without deployment

Run from the repository root with the same pinned checkout. This builds static assets locally and reads the existing public sites. It requires no Cloudflare session.

```sh
(
  export ORIGINS=https://labweave-workspace-261230-bfa311.labweave.workers.dev,https://labweave-forma-261230-bfa311.labweave.workers.dev,https://labweave-relay-261230-bfa311.labweave.workers.dev,https://labweave-vector-261230-bfa311.labweave.workers.dev,https://labweave-flux-261230-bfa311.labweave.workers.dev
  npm run package:sites && bash scripts/verify-live.sh
)
```

For one site, run `node conformance/check_site.mjs <public-site-url>` in the upstream checkout. Use the [runtime instructions](runtime.md) for optional live acceptance. Keep credentials and transcripts private.
