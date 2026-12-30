# LabWeave

LabWeave finds compatible lab sessions across independent provider websites. It runs in the browser and produces a JSON record that another person can check offline.

A 3D scanner, a qualified technician and a workstation can all be available while the combined job is impossible. The technician may leave before the scan ends, or the workstation may start too soon for the file transfer. LabWeave checks the combination and can request a replacement workstation while keeping the scan and supervision unchanged.

**[Open the live workspace](https://labweave-workspace-261230-bfa311.labweave.workers.dev/)** · [Provider integration](docs/sdk.md) · [Validation](docs/validation.md) · [Benchmarks](benchmarks/results.md)

![Verified scan, supervision and processing sessions on a UTC timeline](docs/images/desktop.png)

## Try a repair

The public sites are fictional research testbeds. The planner works without an API key. No booking or payment occurs.

1. Keep the default $80 budget, 30-minute transfer and 14:00 UTC deadline. Choose **Confirm & review access** and approve the three catalog reads. With the sample offers, the plan costs $80 and finishes at 12:30 UTC.
2. Reduce the budget to $75 and confirm again. The scanner and technician cost $50 together, leaving $25 for processing. Vector costs $30.
3. Review the targeted request to Flux. Its $22 workstation brings the total to $72 and moves completion to 13:00 UTC.
4. Download the certificate and open it under **Evidence** to replay the checks. To compare all four catalogs from the start, select **Compare both workstations up front**.

You can also change Vector's price to $40 under **Providers** and revalidate the original $80 plan. Restore the sample afterward. These screenshots show that price change.

| Budget conflict | Verified replacement |
|---|---|
| ![Vector's new price puts the plan $10 over budget](docs/images/conflict.png) | ![Flux replaces Vector while the original deadline and budget remain fixed](docs/images/repaired.png) |

[Mobile view](docs/images/mobile.png)

## How it works

```mermaid
flowchart TD
  A[Requirements form] --> C[Visitor confirms requirements]
  B[Optional agent draft] --> C
  C --> D[Review access to each provider]
  D --> E[Browser runtime and provider action bridges]
  E --> F[Validate structured offers and origins]
  F --> G[Bounded search]
  G -->|Feasible assignment| H[Independent verifier]
  H --> I[Timeline and portable certificate]
  G -->|Eligible conflict| J[Derive workstation filter]
  J -->|Request approval for Flux| D
  G -->|Incomplete search without a plan| K[Unknown]
```

The workspace and four providers run on separate origins. The optional assistant can propose requirements and delegate catalog reads through the pinned Agentic Web runtime. A visitor can confirm the three primary agent receipts locally. The direct planner uses the same provider bridges with its own consent prompt. Only validated structured offers enter the solver.

The TypeScript engine minimizes cost or completion time over the retrieved slots. It checks coverage, qualifications, format, transfer time, budget and deadline. A separate verifier recomputes assignment membership and constraints. A limited search can return a verified plan without establishing optimality.

The front end uses HTML, CSS and JavaScript modules. Node.js builds the static sites, runs the tests and provides the offline verifier. Chrome integration tests use the DevTools Protocol. The hosted testbeds use Cloudflare Workers Static Assets.

## Run locally

Use Node.js 26 or later, npm and Git. Run these commands in a POSIX shell.

```sh
git clone https://github.com/Eman-Yousaf/labWeave.git
cd labWeave
npm ci
npm start
```

Open [localhost:8100](http://localhost:8100). The server also starts Forma, Relay, Vector and Flux on ports 8101–8104. Without the upstream checkout this serves a deterministic preview. For a standalone sample, run `npm run offline` and open `dist/offline.html`.

For the full browser runtime, stop the server and install the pinned source checkout from the LabWeave root. Skip the clone if you already have the checkout.

```sh
git clone https://github.com/cognizant-ai-labs/agentic-web .cache/agentic-web
git -C .cache/agentic-web checkout --detach "$(cat upstream.lock)"
npm start
```

An existing checkout can also be selected with `AGENTIC_WEB`. Use **AI model settings** in the browser for optional inference. Model requests may incur charges. See [runtime setup and consent](docs/runtime.md).

## Check a plan or integrate a provider

```sh
node engine/cli.ts labweave.json
```

The CLI exits with 0 for valid and fresh evidence, 1 for invalid input and 2 for a valid but expired snapshot. It requires no provider connection.

The [SDK example](examples/onboard.ts) adds a fictional technician with a required qualification and exports a verified $79 plan.

```sh
node examples/onboard.ts > plan.json
node engine/cli.ts plan.json
```

For a web integration, configure a provider origin at build time, expose the read-only `read_snapshot` action to the workspace and validate each offer against its expected origin and role. The current site bundle has four provider slots. The [SDK guide](docs/sdk.md) explains replacing Flux. The [protocol](docs/PROTOCOL.md) defines the offer, search and certificate formats.

## Test and reproduce

| Command | Coverage |
|---|---|
| `npm test` | Build, agent wiring, solver, verifier, provider and workflow tests. Runtime tests require the pinned checkout. |
| `npm run build` | Generate the five site roots and offline sample in `dist/`. |
| `npm run integration` | With the pinned checkout, Bash, Chrome and ports 8100–8104 free, run tests, start the sites, exercise Chrome and run the upstream checker. |
| `npm run benchmark` | Regenerate the [raw rows](benchmarks/results.json) and [report](benchmarks/results.md). Timings vary. |

### Synthetic evaluation

The [benchmark](benchmarks/README.md) generates 256 seeded tasks with six catalogs of two slots each. Full retrieval matched independent exhaustive enumeration on all 256 tasks. Both policies found all 167 feasible cases.

| Retrieval policy | Logical reads | Feasible plans | Worse primary objective than full retrieval |
|---|---:|---:|---:|
| Full | 1,536 | 167 | — |
| Conflict-guided | 1,177 | 167 | 55 |

Guided retrieval repaired 111 of 200 initial failures. It stopped at feasibility, which saved 359 simulated reads and sometimes missed cheaper or earlier plans. The browser demo has four catalogs and one alternative. The benchmark measures in-memory retrieval decisions. It excludes network latency and model performance.

## Trust boundaries and limitations

- The supported workflow requires one fixed scan, one covering technician and one compatible workstation. Feasibility and optimality apply only to the supplied snapshot. Denied or failed reads can leave the result unknown.
- Catalog edits stay in browser storage. Storage partitioning can separate an embedded provider from its standalone tab. Prefer the workspace editor and revalidate after edits.
- A certificate checks consistency against supplied evidence. Its digest cannot authenticate providers, guarantee current availability or reserve resources.
- Model providers receive messages and data used in agent turns. Keep credentials out of chat, source control and logs. The [validation record](docs/validation.md) distinguishes scripted browser tests from live inference.

## Project layout and license

See [architecture](docs/architecture.md) and [deployment](deployments/README.md). The solver and verifier live in `engine/`, browser UI and discovery in `web/`, runtime adapters in `agent/`, and build and verification commands in `scripts/`.

LabWeave is [MIT licensed](LICENSE). Full builds include the [Cognizant Agentic Web reference runtime](https://github.com/cognizant-ai-labs/agentic-web) under Apache 2.0. Each site includes the upstream license and a notice describing the local change that disables cookie sharing between localhost ports.
