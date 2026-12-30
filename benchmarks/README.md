# Evaluating catalog retrieval

Run `npm run benchmark -- --check` from the repository root with Node.js 26 to reproduce the [published results](results.md) without changing files. To regenerate [the raw rows](results.json) and the report, run `npm run benchmark`. Neither command contacts providers or models.

## Design

The original evaluation plan specified 256 tasks before the first run. The [generator](scenarios.ts) uses seeds 1–256, retaining failures. Each task has two catalogs per role and two slots per catalog. Prices, deadlines, qualifications, times and formats vary. Odd seeds minimize finish time and even seeds minimize price.

| Policy | Retrieval rule |
|---|---|
| Full (B) | Read all six catalogs before solving. |
| Guided (C) | Read the three primaries, then the first unread alternative implicated by a conflict. Stop at feasibility or when no relevant alternative remains. |

The independent oracle enumerates all 64 combinations per task. Full search must match its feasibility decision and, for feasible tasks, its selected offers including tie-breaking. A guided failure applies only to the retrieved subset. The browser demo offers a single alternative workstation, so the benchmark explores more choices than the UI.

## Reading a row

- `reads` lists zero-based catalog indices in retrieval order. Each entry counts as one simulated read.
- `initially` records the first guided search. A repair changes an initial infeasible result into a valid plan.
- `fullNodes` and `finalNodes` count search nodes for full retrieval and the final guided search respectively.
- `gap` measures the difference from the oracle in cents or minutes. A positive value means the guided plan cost more or finished later. Missing comparisons use `null`.
- `fullMs` and `guidedMs` measure solver time in one process, including cold starts and repeated guided searches. They exclude network and inference latency. CI compares every other field and the summary.

Run `node --test tests/engine.test.ts` for additional boundary and randomized oracle comparisons.

## Optional model baseline (A)

The proposed baseline asks whether independent verification reduces invalid model selections. **No live trials have been run.** Endpoint compatibility remains unverified.

[The harness](live.ts) uses the first 1–30 seeds. Three specialists advise a coordinator that also receives the raw offers. The intended comparison scores the first answer against the same oracle, keeping malformed answers and transport errors separate.

The command `node benchmarks/live.ts 1 --allow-paid` can incur charges. Use it only with authorized access and supply `OTARI_API_KEY` through the environment. Review costs before increasing the count. Private trial records in `.codex-run/` include timestamps, provider settings, returned text, call counts, reported tokens, elapsed time and failure stage. Keep them out of version control.
