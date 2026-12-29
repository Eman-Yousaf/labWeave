# LabWeave application profile 0.1

This application contract is separate from the upstream browser network standard. The offer version of the protocol is fixed by the integration, implicit in standalone rows and bound by the certificate schema. Import the JSON Schema objects `offerSchema`, `requirementsSchema`, `certificateSchema` from engine/contracts.ts. The runtime guards enforce the semantic rules below in addition to structural validation. Extra fields are unsupported.

## SDK

Use Node 26 or the browser build. Start with an explicitly approved origin and the rows returned by its own read action. Set retrieval time at receipt, check expected role, and pass the expected origin from configuration. Never copy the expected origin from the row itself.

```ts
import { normalize, solve, verify, certificate } from './engine/index.ts'
const snapshot = responses.flatMap(({ rows, approvedOrigin }) =>
  rows.map(row => normalize({...row, retrievedAt:new Date().toISOString()}, approvedOrigin)))
const result = solve(confirmed, snapshot, { complete: allApprovedReadsSucceeded })
if (result.status === 'VERIFIED') {
  const report = verify(confirmed, snapshot, result.selected)
  if (report.ok && report.fresh)
    console.log(JSON.stringify(await certificate(confirmed, snapshot, result.selected)))
}
```

## Fixed workflow

Each offer identifies one fixed resource slot by canonical HTTPS providerOrigin (local development also accepts loopback HTTP) and offerId. Only one positive version per identity may appear. Availability uses positive half-open [start,end) ranges in UTC with millisecond precision, exactly as serialized by Date.toISOString for four-digit years. The coordinator rejects alternate date encodings. retrievedAt cannot be in the future. expiresAt is an exclusive evidence limit later than retrieval. Providers must issue realistic expirations. Prices use integer USD cents in [0,10⁹]. Labels are case sensitive.

Requirements select exactly one scan, tech and compute slot in that order. Tech must cover the whole scan and match qualification. Scan output and compute input must have identical format. Tech format and other roles' qualification are unused, conventionally empty. Compute starts at or after scan end plus buffer (0–10080 whole minutes). All three must end by deadline and their full summed price must fit budget in cents. Objective cost minimizes total then latest end, finish reverses those priorities. Ties use origin/offerId in role order. The profile excludes partial slot use, arbitrary task graphs and implicit file conversions.

## Outcomes

Up to 240 unique slots. Default search budget is 100000 recursive nodes and 250 ms including conflict diagnosis, capped at 250000 and 1000 ms. Signal cancellation is cooperative at search boundaries. Synchronous calls cannot process a new UI event mid-search. Limit UI catalogs or run in a disposable worker for interactive cancellation.

VERIFIED requires independent assignment checks and fresh evidence. Only optimal=true establishes optimality over the supplied set. INFEASIBLE means no assignment within this finite set. Missing roles yield a direct witness. Otherwise deletion trials find an inclusion-minimal conflicting subset of constraints relative to fixed role selection if diagnosis finishes. A truncated conflict may contain redundant constraints. UNKNOWN covers invalid input, incomplete evidence and exhausted search without an incumbent. The caller must mark incomplete reads and separately handle refused consent.

## Portable evidence

labweave-plan/0.1 contains req, offers, selected full rows, checks, solver, schema, status, snapshotDigest and digest. Hash the offers array for snapshotDigest, then the whole object excluding digest for digest. Both use SHA-256 over UTF-8, lowercase hexadecimal. Recursively sort object keys by UTF-16 code units, preserve array order, use JSON.stringify scalar encoding and no whitespace. Only bounded integers occur. The verifier recomputes membership including origin, version and timestamps, all constraints, and both hashes. Freshness is separate, conservative across the entire snapshot.

Run `node engine/cli.ts plan.json` offline. Exit codes are 0 for valid and fresh, 1 for invalid, 2 for valid but stale. File limit is 500000 bytes. A digest detects accidental changes. Anyone can recompute it. It establishes neither provenance authenticity, current availability, reservation, optimization nor provider honesty. Re-read approved sources before relying on a result.

### Revalidation and search behavior

The solver returns detached selected rows. To detect a changed version, compare these rows with a refreshed snapshot using `verify(req, refreshed, oldSelected)`. A failed membership check means at least one row differs or disappeared. A changed retrieval timestamp alone also changes membership. Compare business fields separately when explaining why a plan needs revalidation.

Domains are sorted by price then identity. Each partial assignment filters downstream domains and bounds cost by adding the cheapest remaining prices. The maximum of assigned end times and earliest remaining domain ends bounds completion. An assignment prefix loses a tie only when both bounds equal the incumbent objectives and its first different identity sorts later. This lets identical slots from many providers be considered deterministically without enumerating every equivalent triple.

Run `node tests/engine.test.ts` to exercise the maximum snapshot size, cancellation, interrupted search and conflict minimization, revalidation, malformed certificates and tie behavior.
