# [Larry] SCRUM-215 direct Lighthouse comparison

This is a runnable proof of a replacement execution path, not a production service or a claim that the coffee drawer has stopped using PSI.

From the repository with its existing installed dependencies:

```powershell
node scripts/coffee/run-pair.mjs --url=https://www.tomjohn.design/ --strategy=desktop '--chrome=C:\Program Files\Google\Chrome\Application\chrome.exe' --out=tmp/coffee-direct-example
```

`--strategy` is explicitly `desktop` or `mobile`. `--self` optionally supplies the second URL; otherwise it is https://djamespoer.com/. `--chrome` or CHROME_PATH identifies the executable. Output directories must be new: an existing receipt is never overwritten.

Both real URLs run sequentially on the same host. Each has a fresh Chrome process/profile; CDP Browser.getVersion must respond before Lighthouse starts. Both receive a cloned common Lighthouse configuration, same four categories, locale, simulated throttling and viewport. The runner verifies actual result settings and both versions match. It saves full JSON and HTML reports, timings, metrics, warnings and the comparison receipt. Failed/missing results stay failed; they are never scored zero, retried for one side, or replaced from history. Existing coffee tally/response shape is reused.

## Measured proof — November 23, 2026, 18:35 EST

| Site | Performance | Accessibility | Best Practices | SEO | Elapsed |
|---|---:|---:|---:|---:|---:|
| www.tomjohn.design | 97 | 94 | 100 | 100 | 12.246 s |
| djamespoer.com | 95 | 100 | 100 | 100 | 11.284 s |

Actual versions: Chrome157.0.8103.39 and Lighthouse13.5.0. Both actual configSettings match exactly; neither has runWarnings. Full pair23.534s. Existing tally: one win each, two ties. Evidence is in ignored tmp/coffee-direct-tom/{visitor,james}.{lhr.json,html} and receipt.json.

These are controlled INTERNAL measurements. Both profiles receive portfolio.analytics.internal='1' before page scripts; the same GA/Cloudflare collection endpoint interception applies to both. Page assets/scripts are real and otherwise unmodified. DJP's internal preference suppresses its analytics startup; this is disclosed, and these numbers must not be represented as identical to a fresh public PSI profile. No public analytics was deliberately sent. Different versions/conditions can legitimately differ from prior PSI reports. One successful pair demonstrates feasibility, not universal reliability or exact equality of external network/content state.

## Production integration boundary

The public drawer still uses PSI. This script requires Node and Chrome and cannot execute inside the current ordinary Worker. Hosting needs an isolated runner with a pinned Chrome/Lighthouse image and one active comparison per allocated CPU instance. The Worker would submit a job and return its status; the drawer would consume the existing response schema and report results through the existing consent/INTERNAL-aware GA helper. Full report links must point to published artifacts, not the proof's local paths. No new hosting resources, dependencies, scheduler, credentials, GA configuration or production changes were created by this proof.

Before exposing arbitrary public URL jobs, the hosted runner needs controlled outbound access, bounded capacity, cancellation and artifact lifecycle, and a selected hosting/cost model. No internet-facing runner was improvised on James's workstation. PR41's separate handler correction is not included in this branch.
