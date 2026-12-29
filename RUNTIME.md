# Browser agents

The default build serves network previews and local action bindings only. It has no model inference or runtime peer execution. The planner uses separate consented catalog reads. A model answer never becomes solver input. Agent delegation is advisory and separate from deterministic discovery.

Reviewed the [MVP 0.3 draft](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md), [official skill and templates](https://github.com/cognizant-ai-labs/agentic-web/tree/main/skills/agentify-website), and [checker guide](https://github.com/cognizant-ai-labs/agentic-web/tree/main/conformance) via web. Git was unavailable and shell DNS failed. No checkout, pinned commit, live inference or official conformance result yet. Compare the contest's opening revision and reviewed main before release.

## Enable and verify on a connected host

Use an independently reviewed checkout, keep its license and notices with any distribution, and retain its exact revision for reproduction.

```sh
git clone https://github.com/cognizant-ai-labs/agentic-web ../agentic-web
export AGENTIC_WEB="$(cd ../agentic-web && pwd)"
git -C "$AGENTIC_WEB" rev-parse HEAD
npm run build
node agent/check.mjs
npm start
```

The integration generates JSON-form HOCON and uses the official builder and its --check mode. It expects the current skill layout. Each site mounts runtime/index.js with the default consent UI and Otari BYOK configuration. The generated runtime copy changes canUseByokCookie to return false because localhost cookies span ports. Use a clean profile without preexisting cookies and trusted HTTPS hosts in production. Model profiles may persist on the origin. Never enter a key in chat.

Try asking LabWeave to draft a $75 plan. Review the structured fields. Ask Forma's assistant via LabWeave for prices, deny once, then explicitly ask again and approve. Verify the provider's bridge reads the isolated catalog. Check browser storage partitioning across production sites. Inspect network destinations without recording secrets. Reload to clear persistent turn consent. Assistant turns can incur multiple model calls.

From another terminal in the upstream checkout with Chrome available, run the full checks. Supply CONFORMANCE_OTARI_API_KEY through your secret manager for live testing.

```sh
for port in 8100 8101 8102 8103 8104; do
  node conformance/check_site.mjs "http://localhost:$port/" --local-site || exit 1
done
node conformance/check_site.mjs "$PUBLIC_SITE"
```

Repeat the last command for every public origin. Rebuild with production ORIGINS first. Require passing browser and live-model evidence before claiming conformance.
