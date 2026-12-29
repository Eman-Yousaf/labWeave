# Synthetic catalog evaluation

Node v26.15.1, seeds 1–256. Reproduce with node benchmarks/run.ts. See [raw results](benchmarks/results.json) and [design](BENCHMARK_PLAN.md).

Full retrieval agreed with the independent oracle on 256/256 outcomes including tie-breaking. The oracle found 167 feasible tasks.

|Method|Logical reads|Feasible plans|Invalid success claims|Solver time total (ms)|
|---|---:|---:|---:|---:|
|B full|1536|167|0|133.93|
|C guided|1177|167|0|191.42|

Guided search repaired 111 of 200 initial failures. On 55 discoveries the primary objective was worse than full retrieval. Raw gaps are cents for cost or minutes for finish. C requests the first unread alternative role implicated by the conflict and stops at feasibility or exhaustion of relevant catalogs. Its infeasibility labels apply only to the retrieved subset. This measures a synthetic policy using engine conflicts, independent of browser routing. There were zero external calls. No real-model trials, token measurements or cost estimates. Hypothesis A remains untested.
