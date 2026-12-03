# Coffee comparison runner

## SCRUM-233: Google PageSpeed Insights

The drawer POSTs to `/api/coffee`. The Worker checks origin, input and the per-IP limit, then calls the PageSpeed Insights API (`PAGESPEED_API_KEY` secret) for the visitor's site and `https://djamespoer.com/` **in parallel**, with the same selected test (Mobile or Desktop), the four categories and `en-US`. Google fetches the visitor's site; the Worker never does.

- A verdict needs matching Lighthouse version, form factor, locale, Chrome **major** version and throttling/emulation settings. Otherwise the result is `test_mismatch` with no verdict.
- One retry when Google fails fast (under 40 s) with a non-page error. An unreachable page is not retried.
- 120 s per PSI call; the drawer gives up at 130 s.
- A failed visitor scan keeps the djamespoer.com run (`error` set). The R2 summary and opaque report link are unchanged.
- One `coffee_psi` log line per call for `wrangler tail`; never the key.

## Why not Cloudflare Browser Run (SCRUM-215, retired)

SCRUM-215 ran the Lighthouse 13.6 DevTools bundle inside Browser Run's script sandbox. On 2026-12-03 it failed every real page: djamespoer.com (`/`, `/about`, `/resume`) and apple.com returned `422 Script execution failed`, while example.com passed and accessibility/SEO-only audits passed. The performance audit is what the sandbox cannot finish. Its 600 browser-seconds per day on Workers Free was also shared with other account work. Diagnosis: SCRUM-233.

## Manual fallback

The drawer's manual Chrome DevTools Lighthouse steps remain for `browser_quota`, which this runner no longer returns.
