# LabWeave

**Independent agents. One feasible plan. Every constraint checked.**

A scanner can be available, a technician qualified and a workstation free, yet their combination can still miss a deadline. LabWeave combines time slots across provider sites, checks them independently and narrows the next request when a plan breaks.

**Development testbed.** All four providers are fictional. No reservations or payments occur. The official network builder and file rules ran locally. Chrome and the upstream checker passed locally with scripted inference. Live inference remains unverified. See [acceptance evidence](ACCEPTANCE_TESTS.md).

[Open the deployed workspace](https://labweave-workspace-261230-bfa311.labweave.workers.dev/). All five public sites passed the official checker with scripted inference. Planning, repair and evidence replay need no model key.

## Launch

Use Node 26, npm, Git and Chrome. No app packages are needed. Use the [pinned checkout instructions](RUNTIME.md) for a new machine. The build auto-detects .cache/agentic-web, ../agentic-web or ~/.codex-run/upstream-agentic-web, or accepts AGENTIC_WEB. Keep the checkout clean.

```sh
npm ci
npm start
```

Open [LabWeave](http://localhost:8100) using the exact hostname. The workspace and providers must use the same configured URLs. Local servers bind to loopback only.

|Port|Test site|Responsibility|
|---|---|---|
|8100|LabWeave|Confirm requirements, solve, verify and export|
|8101|Forma|Provide a fixed 3D scanning session|
|8102|Relay|Provide qualified supervision for the entire scan|
|8103|Vector|Process the scan output|
|8104|Flux|Answer a filtered workstation request|

### Try a price change

1. Confirm the sample fields, review the named origins and allow the catalog reads. The seed costs $80 and finishes at 12:30 UTC. Expand each interval for provenance.
2. In **Providers**, open Vector, raise the price from $30 to $40 and save. Return to the planner and revalidate. The cheapest combination now exceeds budget by $10.
3. Review the targeted request for an OBJ workstation costing at most $30. Approve Flux. The testbed has a $72 combination that finishes at 13:00. A $71 budget rules out both combinations.
4. Download a certificate and check it under **Evidence** or with `node engine/cli.ts path/to/labweave.json`. The CLI exits 0 for valid and unexpired, 2 for valid but expired and 1 for rejected input.

Use a clean browser or **Restore sample** at each provider to reset expired or edited data. State is browser-local. Use the embedded directory editor when a browser partitions third-party storage. Each session expires by its start or after 24 hours, whichever comes first.

The **Assistant** uses the official browser runtime with a visitor-configured model. It can ask a provider about prices or propose a requirements draft. The model provider receives prompts and the page data the assistant reads. Never paste a credential into chat. The visitor must apply the proposal, confirm requirements and authorize catalog access. The planner reads structured action receipts, independently of any assistant prose. Planning and evidence replay need no key.

**Offline rehearsal** is available in dist/offline.html after a build. Without the upstream checkout, use `npm run offline` to create a labeled data-only preview. Its local samples, narrow request template and price editor cannot demonstrate networking or AI.

## Verify

With ports 8100–8104 free and the official checkout available, run `npm run integration`. This builds, runs Node tests and upstream file rules, starts the five sites, exercises Chrome and calls the full official checker for each site. The Chrome suite uses a fresh profile, scripted model replies and real site requests. It saves screenshots to screenshots/ on successful capture.

|Command|Scope|
|---|---|
|npm test|Build plus Node tests, including scripted reference-engine turns when available|
|npm run review:files|Upstream SiteCheck on local response fixtures only|
|npm run browser|Chrome against the running sites|
|npm run conformance|Official checker against the configured running origins|
|npm run benchmark|Rebuild seeded raw results and research report|

The [synthetic study](BENCHMARK_RESULTS.md) matched the full oracle in 256/256 cases. Guided retrieval found all 167 feasible cases with 1,177 simulated reads versus 1,536 for full retrieval. It missed the best primary objective in 55 cases. The benchmark has six catalogs. The interactive testbed has four and one alternative read. Live trials remain at zero.

## Develop and deploy

- [Architecture and data flow](ARCHITECTURE.md) · [Contracts and trust](PROTOCOL.md) · [Integration guide](SDK.md)
- [Runtime and upstream setup](RUNTIME.md) · [Research design](BENCHMARK_PLAN.md) · [Testbed demo](DEMO_SCRIPT.md)
- [Progress](PROGRESS.md) · [Release checklist](SUBMISSION_CHECKLIST.md)

Set ORIGINS to the five comma-separated HTTPS origins in table order, without paths or trailing slashes. Run `npm run package:sites` and upload each directory listed in dist/targets.json to the root of its own static host. Preserve .well-known, runtime licenses, CORS and JavaScript MIME types. Configure hosts that ignore _headers explicitly. Allow the workspace to frame provider editors and action bridges. Run `npm run browser` and `npm run conformance` with the same ORIGINS, and verify actual model calls and consent under [RUNTIME.md](RUNTIME.md). For Cloudflare Workers, see the [deployment guide](deployments/README.md).

Original code uses [MIT](LICENSE). Reference artifacts are generated from [Cognizant Agentic Web](https://github.com/cognizant-ai-labs/agentic-web) under Apache 2.0. Each official build carries runtime/LICENSE.txt and NOTICE.txt. The local runtime copy disables loopback key-cookie sharing across ports.

## Two ways to collect evidence

Try $80 with the default slots, then change the budget to $75. Approve the narrower Flux request. For a scheduling conflict, use $80 and 45 minutes of transfer. Select **Compare both workstations up front** to see how the objective changes the choice. The lowest cost is $72 and the earliest finish costs $80 with unedited samples.

With a configured model, ask the assistant for a draft, review it and ask for unfiltered offers from Forma, Relay and Vector. Review each contact. Once all three bridge responses arrive, confirm the agent reads in Requirements. This consumes the receipts locally. Refusals and incomplete reads never authorize a new request. Chat text has no evidentiary role. Chrome exercises this path with scripted inference. Live model performance is unknown.

## Add a compatible staff provider locally

Run the [standalone SDK example](examples/onboard.ts) with Node 26. It introduces a new fictional Laser-L3 supervisor after a qualification conflict and verifies a $79 replacement. No web peer permissions change.

```sh
node examples/onboard.ts > /tmp/labweave-plan.json
node engine/cli.ts /tmp/labweave-plan.json
```

[Post-deployment checker findings](submission/conformance.json) · [Public Chrome interoperability](https://github.com/Eman-Yousaf/labWeave/actions/runs/52720194152) · [Budget conflict](submission/conflict.png) · [Repaired plan](submission/repaired.png) · [Mobile view](submission/mobile.png)
