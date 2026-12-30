# LabWeave evaluation plan
Written before running the suite. Run from repository root with Node 26.

1. A language-model planner can return invalid combinations. Test whether independent checking reduces invalid successes on the same inputs. This hypothesis requires real model access. Never substitute a synthetic model.
2. Targeting alternatives after conflict can save requests, possibly at the cost of coverage or objective quality. Report both effects.
3. The bounded solver should match independent exhaustive enumeration when allowed to complete.

Use 256 synthetic instances, individually seeded 1 through 256. Each has three primary catalogs and three alternatives, two fixed intervals per catalog. Vary costs, deadlines, qualifications, timing and file compatibility. Alternate objectives. Keep every task, including failures. No sampling based on success.

* B requests all six catalogs then solves. C starts with the same three primaries and only asks for alternatives related to the conflict. Both have the same six-call ceiling. Count logical catalog reads in memory, excluding initial local metadata. No actual network traffic. Compare against a Cartesian-product oracle over the union. Independently check feasibility and lexicographic objective, record discovery and repair, search nodes, false claims, primary objective differences, elapsed solver milliseconds. Single-process timings include cold-start effects and exclude network latency.
* A, when authorized model access is available, uses the first 30 of those tasks. Independent resource agents should report their own offers to a coordinating model, which selects IDs or reports infeasibility. Include all offers, constraints, units and optimization instructions. Preserve the raw first response for scoring, including failures. Cross-check selections with the same oracle. Report provider, model, settings, tokens and cost if available.
* Run `node --test tests/engine.test.ts` for boundary cases and `node benchmarks/run.ts` to regenerate the raw results and report. Compare counts rather than timings across runs.

Optional baseline A harness in benchmarks/live.ts uses three specialist calls plus one coordinator per seed. It gives the coordinator raw offers as well as specialist advice. Supply OTARI_API_KEY only via the process environment on an authorized machine. The command `node benchmarks/live.ts 1 --allow-paid` can incur charges. Replace 1 with up to 30 after reviewing cost. Output stays in .codex-run. Count malformed answers and transport errors separately. No such trials were executed here. Endpoint compatibility remains to be verified.

Each private trial row includes UTC start, provider, request settings, returned text, call count, token count when reported, elapsed time and failure stage. Never commit the trial log. Malformed coordinator outputs count as failures. Transport and provider payload errors stop further calls.
