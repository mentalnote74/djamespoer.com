# Homepage campaign links

## Application visits

The Worker adds a reporting key only for a verified application card. Referral
cards, generic role pages and unknown codes do not receive it. The key is the
first 12 bytes of SHA-256 over `portfolio:v1:` plus the public route code,
encoded as lowercase hexadecimal. It is pseudonymous. Anyone with a known
link can compute its key. Keep the archive and joined results private.

GA4's Page location contains `app_ref` and a random `app_visit` on measured
pages and actions. Neither changes the browser URL. A matching campaign can
resume in the same tab after reload. After 30 minutes of inactivity the next
tracked action starts a new visit. A fresh untagged landing has no attribution.
Consent and INTERNAL checks apply before visit storage. The landing also sets
manual ad content to the reporting key. Use Page location for the event join.

Use Node 24 with the read-only GA access token and a private local JSON array
of Sent Résumé Archive rows (columns A–H only) in the ignored tmp folder.

```sh
node scripts/analytics/report.mjs 2026-12-30 2026-12-31
node scripts/analytics/application-visits.mjs tmp/archive.json tmp/analytics-reports/2026-12-30-2026-12-31.json
```

For connector reads use dimensions `dateHourMinute`, `pageLocation`, `eventName`
and metrics `eventCount`, `userEngagementDuration`. Filter Page location
to contain `app_ref=`. Report active seconds, pages and actions by visit.
Minute buckets do not order actions within the same minute. A click indicates
intent, and an exposure means the element appeared. Neither proves a person
read it. Missing activity is unknown. A shared link identifies its source
application, never the visitor. Ambiguous or absent archive matches have a
null application. Do not count agency links as job applications.

## Public routes

The untagged homepage stays at `/`. A homepage campaign appends a code as its only path segment. Internal content pages carry the code in `?campaign=<campaign-id>` alongside any existing UTMs. The home link returns to the tagged homepage, including after an interior-page reload. Older query-only links carry their original UTMs. Known site routes keep priority, and unknown valid homepage codes serve the default. The default homepage and each role homepage point to their own untagged URL as canonical. An application URL points to its selected role homepage, or to `/` when its base is the default homepage. The sitemap lists the default and role homepages and the standalone `/a-z` case study.

| Homepage code | Audience                  |
| ------------- | ------------------------- |
| c-k7m2        | Senior Front-End Engineer |
| c-r4v8        | Front-End Architect       |
| c-t6q3        | Design Engineer           |
| c-m9x2        | Design Systems Engineer   |
| c-p3h7        | Senior UX Engineer        |
| c-w8n4        | Accessibility Engineer    |

Staff Front-End Engineer uses the architecture code when the role emphasizes technical direction and the engineering code when it emphasizes hands-on delivery.

Keep the established UTM query parameters after the path. The code chooses the published content. UTM parameters record the source, placement and destination. Example: `/c-k7m2?utm_source=resume-direct&utm_medium=resume&utm_campaign=job-search&utm_content=header-site`. Preserve the established source values, and keep names, emails and private application identifiers out of URLs. Previously issued links stay valid.

During local testing, use these paths only on the INTERNAL preview. Switch new employer-facing links after confirming the matching route is live. Keep the bare domain as the fallback. Formatting changes go into a reviewed page document using the allowed semantic elements, classes and IDs. Link tagging does not edit content or formatting.
