# Browser agents

LabWeave targets [MVP Profile 0.3](https://github.com/cognizant-ai-labs/agentic-web/blob/b747a436d67a61ba09849e582977e732480575fd/docs/worldwide_agentic_web_mvp_spec.md). The [reference runtime and builder](https://github.com/cognizant-ai-labs/agentic-web/tree/b747a436d67a61ba09849e582977e732480575fd/skills/agentify-website) and [checker](https://github.com/cognizant-ai-labs/agentic-web/tree/b747a436d67a61ba09849e582977e732480575fd/conformance) are pinned together at the revision in `upstream.lock`. Local builds without a checkout serve network previews only. Set `LABWEAVE_OFFLINE=1` to explicitly select that mode.

The official builder and its `--check` mode ran successfully for all five networks. The local URL notices require replacing all origins before hosting. The remaining builder warning about CRUSE is intentional. The planner owns the requirement fields and verification display, so assistant replies use prose without model-generated forms. These build checks do not establish browser conformance. See [validation](validation.md) for release evidence.

## Data and consent

* LabWeave's front agent reads draft values, confirmed requirements and previously retrieved evidence through `website_read_snapshot`. Only the requirements editor calls `website_propose_requirements` to stage a proposal. Applying a proposal replaces editable fields and invalidates prior planning results. Only the visitor can confirm the draft and start planning.
* Each provider's front agent can read its site's catalog. Its bridge shares just this read with the configured workspace origin. The optional `filter` object carries maximum USD cents (`max`), earliest start (`after`), latest end (`by`) and exact `format`. Timestamps use UTC with milliseconds.
* Chat delegates through network URLs in the coordinator tool list under a closed peer policy. Consent applies before remote calls. All inference runs through the visitor's configured router. The planner separately requests permission for structured reads and never parses chat answers as offers.
* `links.json` has no visitor-rebindable slots. Partner URLs are explicit in the network. The build uses nsdeploy protocol names for discovery files. Its MCP metadata advertises no public facade.

## Enable and verify on a connected host

Use an independently reviewed checkout, keep its license and notices with any distribution, and retain its exact revision for reproduction.

```sh
git clone https://github.com/cognizant-ai-labs/agentic-web ../agentic-web
export AGENTIC_WEB="$(cd ../agentic-web && pwd)"
git -C "$AGENTIC_WEB" checkout --detach "$(cat upstream.lock)"
git -C "$AGENTIC_WEB" rev-parse HEAD
npm run build
node agent/check.mjs
npm start
```

The integration generates JSON-form HOCON and uses the official builder. The project build verifies the upstream Git revision and checks the skill and checker for local changes. Each site mounts runtime/index.js with the default consent UI and Otari BYOK configuration. The generated runtime copy changes `canUseByokCookie` to return false because localhost cookies span ports. Use a clean profile without preexisting cookies and trusted HTTPS hosts in production. Model profiles may persist on the origin. Never enter a key in chat.

Try asking LabWeave to draft a $75 plan. Review the structured fields. Ask Forma's assistant via LabWeave for prices, deny once, then explicitly ask again and approve. Verify the provider's bridge reads the isolated catalog. Check browser storage partitioning across production sites. Inspect network destinations without recording secrets. Reload to clear persistent turn consent. Assistant turns can incur multiple model calls.

From another terminal in the upstream checkout with Chrome available, run the full checks. Supply CONFORMANCE_OTARI_API_KEY through your secret manager for live testing. Use --scripted-only for a development check without live inference. Test peer workflows separately because --local-site allows only one local site per invocation.

```sh
for port in 8100 8101 8102 8103 8104; do
  node conformance/check_site.mjs "http://localhost:$port/" --local-site || exit 1
done
node conformance/check_site.mjs "$PUBLIC_SITE"
```

Repeat the last command for every public origin. Rebuild with production ORIGINS first. Require passing browser and live-model evidence before claiming conformance.
