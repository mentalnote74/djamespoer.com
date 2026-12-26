# Hunt readers

Run `node --test server/hunt/readers.test.mjs` with Node 24. The fixtures are reduced public responses from Dec 26, 2026. Only fields used for parsing or identifying listings are retained. Workday uses a Salesforce Slack detail response. The remaining tests replay board or feed excerpts. No test contacts a provider.

Use `listBoard(target)`, `checkJob(httpsUrl)` and `idKey(httpsUrl)` from registry.mjs with trusted server targets. Supply Paylocity's All Jobs GUID as `paylocity:<guid>`, Jobvite's tenant as `jobvite:progress` and a reviewed SuccessFactors domain as `successfactors:jobs.bostonscientific.com`. HTML readers cover the returned page only. Confirm a template with a fixture before allowing another SuccessFactors domain. The UKG board returned 403 and iCIMS portal hostnames did not resolve. Neither is enabled.

Keep unknown results (open null) pending. Use retry(http) for backoff. The private caller owns filtering, scheduling and durable deduplication. Existing shortened identity keys are preserved for compatibility. Workable uses its public widget GET for discovery.

Pass board reads (target, http, count), distinct candidate rows (board, url, status), and the set of confirmed GO URLs for the same reporting window to report.mjs. Live candidates count status new. Errors include failed reads and unresolved candidate checks. The caller must supply actual decisions. No production bindings or scheduler are included.
