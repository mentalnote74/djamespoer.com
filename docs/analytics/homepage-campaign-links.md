# Homepage campaign links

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
