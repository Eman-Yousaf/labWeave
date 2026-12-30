# LabWeave

**Find a compatible lab schedule across independent catalogs, then repair it when a price changes.**

[Open the workspace](https://labweave-workspace-261230-bfa311.labweave.workers.dev/)

## What it does

A scanner, technician and workstation can each be available while the combined job exceeds the budget or misses the deadline. LabWeave asks permission to read independent provider catalogs, searches their fixed offers in the browser and shows why a schedule fits or fails.

When a workstation gets more expensive, LabWeave calculates the remaining budget and compatible time window. The user reviews that narrower request before asking another provider. A separate verifier checks the replacement against the original requirements. Users can export the inputs and replay the result without contacting a provider.

The optional assistant can propose requirements or ask a partner for help. Users decide which proposals to apply and which partner requests to allow. The planner uses structured provider data for prices and validates constraints independently of model text.

## Try the testbed

1. Open the workspace in a fresh browser profile. Keep the default $80 budget and 14:00 UTC deadline. Planning requires no model key.
2. Choose **Confirm & review access**. Deny once to see the request stop. Repeat and allow one read. The plan costs $80 and finishes at 12:30 UTC.
3. Under **Providers**, open Vector and change USD from 30 to 40. Save the session, close the editor and revalidate. Approve the fresh read. The three sessions now cost $90.
4. Review the targeted request for an OBJ workstation costing at most $30. Allow the Flux read. The replacement plan costs $72 and finishes at 13:00 UTC.
5. Download the certificate. Under **Evidence**, open that JSON file to replay the checks. Restore the Vector sample under **Providers** before repeating.

All facilities are fictional. Edits stay in browser storage. Certificates check internal consistency, not provider identity or current availability. No booking or payment occurs.

## Evaluation

The full search matched an exhaustive oracle on 256 synthetic cases. Guided search used 1,177 catalog reads compared with 1,536 for full retrieval. It found all 167 feasible cases, but returned a worse primary objective on 55. The benchmark measures a simulated retrieval policy. It does not measure real-world savings or model performance.
