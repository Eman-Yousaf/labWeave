# Browser boundaries

```mermaid
flowchart LR
  U[Visitor] --> D[Review requirements]
  A[Coordinator agent] --> Q[Requirements editor]
  Q -->|Pending proposal| D
  A -->|Runtime consent| P[Provider agents]
  P -->|Read only| B[Provider action bridges]
  D --> C[Confirm and allow one read]
  C --> M[Resolve allowed network metadata]
  M --> B
  B -->|Structured receipt| V[Origin and contract validation]
  V --> S[Bounded search]
  S -->|Known conflict| F[Specific workstation filter]
  F --> C
  S -->|Assignment| I[Independent checks]
  I --> E[JSON evidence]
  E --> R[Browser or Node replay]
```

## Five independent static roots

scripts/build.mjs strips erasable TypeScript, rewrites module imports and copies each agent build. The server serves files only. Browser-local storage holds fixed offers independently for each origin and visitor. An editor in an iframe uses the same top-level site partition as reads. Direct access to a different top-level site may use a separate storage partition, so prefer the embedded directory editor on public deployments.

## Two paths to the same catalog

Chat delegation uses the official engine and runtime consent cards. Providers have access to their own read action. The requirements editor can stage new settings. Applying them clears previous results. Only a visitor can confirm and allow a planning request.

Planning uses a separate explicit approval per request. web/discovery.js checks the local network's allowed origins, deny list and published tool references, resolves the named peer, checks its manifest and front agent, then uses the official ActionBridgeClient in a hidden provider frame. Only an exposed bridge read named read_snapshot can run. The bridge checks the calling origin. The planner consumes the structured response, never a model summary. A request expires after ten seconds. Metadata reads omit credentials, refuse redirects and cap each document at 128 KiB. The coordinator accepts at most eight rows and 24,000 JSON characters per response. Origins, capability, identity, slot contents and freshness are validated.

Evidence expires locally without polling. Provider edits from the embedded editor flag the previous results for revalidation. Revalidation rereads the approved catalogs. A failed search can preserve a compatible scanner and technician and request a workstation from Flux at most once per confirmed scenario. A fresh revalidation after repair reads all four catalogs. The browser search is synchronous with a 5,000-node, 150 ms target. The benchmark policy covers more alternative roles than the UI.

## Fallback boundaries

The no-upstream preview uses a dedicated read.html frame and exact origin and source checks. The file-only artifact embeds synthetic .invalid origins and local samples. Neither fallback runs agents. Previews are for development and rehearsal only. Production packaging requires a pinned official checkout.

## Delegated evidence

The coordinator wraps its own pinned ActionRegistry.register after boot, before remote actions register. Only unfiltered, successful bridge read_snapshot results for the three primary origins enter the in-memory review panel. Each response passes through accept using the registered scope, then the solver checks the full snapshot on confirmation. Filtered responses cannot establish catalog completeness. Expiry, embedded edits and completed planning clear staged reads. Separate-tab edits require revalidation. The integration depends on the pinned registry signature and must be retested on upgrades.

The comparison checkbox includes Flux in the initial consent. Default discovery still requests Flux only after an eligible conflict. Unedited samples roll to the next UTC day on a subsequent visit. Explicit edits remain local and can expire. A shared write service would require provider identity and access control beyond the fictional testbed.
