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
A direct landing on a tagged inner page asks `/api/applications/key/<code>` for the key first. Consent and INTERNAL checks apply before that request and before visit storage. The landing also sets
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

The untagged homepage stays at `/`. A homepage campaign appends a code as its only path segment. Internal content pages carry the code in `?campaign=<campaign-id>` without forwarding legacy query tags. The home link returns to the tagged homepage, including after an interior-page reload. Older query-only links are understood on entry only. Known site routes keep priority, and unknown valid homepage codes serve the default. The default homepage and each role homepage point to their own untagged URL as canonical. An application URL points to its selected role homepage, or to `/` when its base is the default homepage. The sitemap lists the default and role homepages and the standalone `/a-z` case study.

| Homepage code | Audience                  |
| ------------- | ------------------------- |
| c-k7m2        | Senior Front-End Engineer |
| c-r4v8        | Front-End Architect       |
| c-t6q3        | Design Engineer           |
| c-m9x2        | Design Systems Engineer   |
| c-p3h7        | Senior UX Engineer        |
| c-w8n4        | Accessibility Engineer    |

Staff Front-End Engineer uses the architecture code when the role emphasizes technical direction and the engineering code when it emphasizes hands-on delivery.

Every new link uses the code alone: `/c-<code>` for the homepage and `/<page>?campaign=c-<code>` for any other page. Never add `utm_` parameters to a new link. Previously issued UTM links stay valid. Keep names, emails and private application identifiers out of URLs.

During local testing, use these paths only on the INTERNAL preview. Switch new employer-facing links after confirming the matching route is live. If a code isn't live yet, hold the link. Never send the bare domain. Formatting changes go into a reviewed page document using the allowed semantic elements, classes and IDs. Link tagging does not edit content or formatting.

## Private campaign history

A code identifies one record in `campaign_history`. Its nullable parent references another code. The owner can trace any recorded code in Refer James → Campaign history. A job issued separately can be attached once to a verified source by its owner. Existing referral parents are retained. Unknown origins stay unknown.

An article has a permanent ID in `articleIds` and one code per share channel. Register new articles and their channel rows together. Keep old IDs when content is unlisted. Native shares and copies identify the method only. A channel is evidence of the link used, not proof of which app opened it.

New referral records inherit the verified landing code. They do not expose previous codes to recipients. The owner can set a source on a new mynetwork draft. Edits, revocation and delivery outcomes do not rewrite its ancestry. Only authenticated owner reads expose the ordered history.
