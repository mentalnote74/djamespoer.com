# Tagged links for the job search (SCRUM-281)

> **Retired for new links on 2026-12-31.** Use the routing codes in [homepage-campaign-links.md](homepage-campaign-links.md) and the Tagged links rule in `AGENTS.md`. The UTM links below still work and stay recorded here so reports can decode them. Never send out a new one. The `?r=` article codes at the end are current.

Ready-to-paste links for LinkedIn, ApplyAll, résumés sent directly, and an email signature. Each link lands on `djamespoer.com` with the campaign parameters below. James places the LinkedIn links himself.

Measurement ID: `G-WQBYGF4Z8F`. This property records a visit only when the browser loads `djamespoer.com` or `www.djamespoer.com`. A link that stays on LinkedIn or GitHub never appears here.

## Convention

| Parameter | Value |
| --- | --- |
| `utm_campaign` | `job-search` |
| `utm_source` | `applyall`, `linkedin`, `resume-direct`, `email-signature`, or `website` |
| `utm_medium` | `resume`, `profile`, `post`, `email`, or `resume_download` |
| `utm_content` | One slug per link. See below. |

`resume-direct` is a résumé sent directly or to a recruiter, outside ApplyAll. `email-signature` is the signature on mail James sends. `utm_source=website` with `utm_medium=resume_download` means a résumé PDF downloaded from djamespoer.com. The live file `public/assets/resume/d-james-poer-resume.pdf` already uses that pair, and this convention does not retag it.

### How to choose `utm_content`

Use one stable slug for what the link is. The same destination keeps the same slug on every channel, so a report can compare channels. Source and medium already say where the link was placed.

- Homepage and the résumé header: `header-site`.
- A project or feature: a short name for that destination. Use the last path segment when it is already clear (`sign-in`, `thingamajob`, `buildometer`, `shady-white-van`, `creative-town`, `ips`, `tcc`).
- When the path is an abbreviation, use the fuller slug already printed in the live résumés: `exl-lifepro` for `/case-studies/exl`, and `dreyer-reinbold` for `/case-studies/dr`.
- A LinkedIn post that needs its own row gets its own slug, still following the pattern below. The featured link and the résumé project link for Thingamajob both use `thingamajob`; `utm_source` and `utm_medium` separate them.

Every value, for every parameter, must match:

```text
^[a-zA-Z0-9_.-]{1,80}$
```

Letters, digits, underscore, dot, and hyphen only, 1 to 80 characters. The landing-page collector forwards `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, and `utm_term` only when each value matches that pattern. Any other value is dropped before it is sent. Keep names, email addresses, phone numbers, and personal IDs out of every parameter.

## Where to read the results

In GA4, open **Reports > Acquisition > Traffic acquisition** and set the dimension to **Session source / medium**. These links show as `applyall / resume`, `linkedin / profile`, `linkedin / post`, `resume-direct / resume`, `email-signature / email`, or `website / resume_download`, with session campaign `job-search`. Break the same report down by session manual ad content to see `utm_content`.

Collection runs when analytics is allowed. The preference defaults to allowed when it has never been set. A saved denial turns collection off, and a browser with `portfolio.analytics.internal` set to `1` is suppressed as well. A visit with analytics off does not create a session in this property.

LinkedIn profile links and GitHub profile links cannot be tracked in this property. They do not land on `djamespoer.com`.

## Ready-to-paste links

### LinkedIn featured link

```text
https://djamespoer.com/thingamajob?utm_source=linkedin&utm_medium=profile&utm_campaign=job-search&utm_content=thingamajob
```

### LinkedIn website field

```text
https://djamespoer.com/?utm_source=linkedin&utm_medium=profile&utm_campaign=job-search&utm_content=header-site
```

### LinkedIn post

Use `utm_medium=post`. This is the Thingamajob post. A different post gets a different `utm_content` slug.

```text
https://djamespoer.com/thingamajob?utm_source=linkedin&utm_medium=post&utm_campaign=job-search&utm_content=thingamajob
```

### ApplyAll résumé

`utm_source=applyall` and `utm_medium=resume`.

Header:

```text
https://djamespoer.com/?utm_source=applyall&utm_medium=resume&utm_campaign=job-search&utm_content=header-site
```

Project links:

```text
https://djamespoer.com/sign-in?utm_source=applyall&utm_medium=resume&utm_campaign=job-search&utm_content=sign-in
https://djamespoer.com/thingamajob?utm_source=applyall&utm_medium=resume&utm_campaign=job-search&utm_content=thingamajob
https://djamespoer.com/buildometer?utm_source=applyall&utm_medium=resume&utm_campaign=job-search&utm_content=buildometer
https://djamespoer.com/case-studies/shady-white-van?utm_source=applyall&utm_medium=resume&utm_campaign=job-search&utm_content=shady-white-van
https://djamespoer.com/case-studies/creative-town?utm_source=applyall&utm_medium=resume&utm_campaign=job-search&utm_content=creative-town
https://djamespoer.com/case-studies/exl?utm_source=applyall&utm_medium=resume&utm_campaign=job-search&utm_content=exl-lifepro
https://djamespoer.com/case-studies/ips?utm_source=applyall&utm_medium=resume&utm_campaign=job-search&utm_content=ips
https://djamespoer.com/case-studies/tcc?utm_source=applyall&utm_medium=resume&utm_campaign=job-search&utm_content=tcc
https://djamespoer.com/case-studies/dr?utm_source=applyall&utm_medium=resume&utm_campaign=job-search&utm_content=dreyer-reinbold
```

### Direct-send résumé

`utm_source=resume-direct` and `utm_medium=resume`. Same paths and the same `utm_content` slugs as ApplyAll.

Header:

```text
https://djamespoer.com/?utm_source=resume-direct&utm_medium=resume&utm_campaign=job-search&utm_content=header-site
```

Project links:

```text
https://djamespoer.com/sign-in?utm_source=resume-direct&utm_medium=resume&utm_campaign=job-search&utm_content=sign-in
https://djamespoer.com/thingamajob?utm_source=resume-direct&utm_medium=resume&utm_campaign=job-search&utm_content=thingamajob
https://djamespoer.com/buildometer?utm_source=resume-direct&utm_medium=resume&utm_campaign=job-search&utm_content=buildometer
https://djamespoer.com/case-studies/shady-white-van?utm_source=resume-direct&utm_medium=resume&utm_campaign=job-search&utm_content=shady-white-van
https://djamespoer.com/case-studies/creative-town?utm_source=resume-direct&utm_medium=resume&utm_campaign=job-search&utm_content=creative-town
https://djamespoer.com/case-studies/exl?utm_source=resume-direct&utm_medium=resume&utm_campaign=job-search&utm_content=exl-lifepro
https://djamespoer.com/case-studies/ips?utm_source=resume-direct&utm_medium=resume&utm_campaign=job-search&utm_content=ips
https://djamespoer.com/case-studies/tcc?utm_source=resume-direct&utm_medium=resume&utm_campaign=job-search&utm_content=tcc
https://djamespoer.com/case-studies/dr?utm_source=resume-direct&utm_medium=resume&utm_campaign=job-search&utm_content=dreyer-reinbold
```

### Email signature

`utm_source=email-signature` and `utm_medium=email`. Homepage:

```text
https://djamespoer.com/?utm_source=email-signature&utm_medium=email&utm_campaign=job-search&utm_content=header-site
```

## Currently deployed

Checked on 2026-12-06 from the PDF link annotations (poppler `pdftotext` for the visible text, and the `/URI` annotations for the real targets). No PDF was changed.

Both of today's short-form résumés use the same ten `utm_content` values:

| `utm_content` | Path |
| --- | --- |
| `header-site` | `/` |
| `sign-in` | `/sign-in` |
| `thingamajob` | `/thingamajob` |
| `buildometer` | `/buildometer` |
| `shady-white-van` | `/case-studies/shady-white-van` |
| `creative-town` | `/case-studies/creative-town` |
| `exl-lifepro` | `/case-studies/exl` |
| `ips` | `/case-studies/ips` |
| `tcc` | `/case-studies/tcc` |
| `dreyer-reinbold` | `/case-studies/dr` |

### ApplyAll copy

The ApplyAll résumé from this review (md5 `a4361d51534f8b412d2034f00280481b`) tags every site link with:

```text
utm_source=applyall&utm_medium=resume&utm_campaign=job-search
```

Those targets are the ApplyAll links in the ready-to-paste section above. The file also links out to the public LinkedIn profile and the public GitHub profile. Those two leave this property, as described above.

### Site download

`public/assets/resume/d-james-poer-resume.pdf` (md5 `fee3f807aed68affc014f5bb7c89a505`) is the file merged on 2026-12-06 in PR #101. The other résumé supplied for this review is the same file, byte for byte. It uses the same paths and the same `utm_content` values, with this query instead:

```text
utm_source=website&utm_medium=resume_download&utm_campaign=job-search
```

Full links as deployed:

```text
https://djamespoer.com/?utm_source=website&utm_medium=resume_download&utm_campaign=job-search&utm_content=header-site
https://djamespoer.com/sign-in?utm_source=website&utm_medium=resume_download&utm_campaign=job-search&utm_content=sign-in
https://djamespoer.com/thingamajob?utm_source=website&utm_medium=resume_download&utm_campaign=job-search&utm_content=thingamajob
https://djamespoer.com/buildometer?utm_source=website&utm_medium=resume_download&utm_campaign=job-search&utm_content=buildometer
https://djamespoer.com/case-studies/shady-white-van?utm_source=website&utm_medium=resume_download&utm_campaign=job-search&utm_content=shady-white-van
https://djamespoer.com/case-studies/creative-town?utm_source=website&utm_medium=resume_download&utm_campaign=job-search&utm_content=creative-town
https://djamespoer.com/case-studies/exl?utm_source=website&utm_medium=resume_download&utm_campaign=job-search&utm_content=exl-lifepro
https://djamespoer.com/case-studies/ips?utm_source=website&utm_medium=resume_download&utm_campaign=job-search&utm_content=ips
https://djamespoer.com/case-studies/tcc?utm_source=website&utm_medium=resume_download&utm_campaign=job-search&utm_content=tcc
https://djamespoer.com/case-studies/dr?utm_source=website&utm_medium=resume_download&utm_campaign=job-search&utm_content=dreyer-reinbold
```

`website` and `resume_download` are part of this convention. Visits from this file show up in Traffic acquisition as `website / resume_download`. The PDF is not retagged.

### Long-form PDF

`public/assets/resume/d-james-poer-comprehensive.pdf` links the same paths with no `utm_*` parameters. It is live and untagged.

## Resolved

`utm_source=website` and `utm_medium=resume_download` are in the convention above. They mean a résumé PDF downloaded from the site. The deployed file stays as it is. This document does not retag it.

## Blognostisphere article referrals (SCRUM-298)

Use `?r=XX` for article sharing. Codes are case-sensitive public labels. GA receives the
article slug as the campaign and the decoded values below. Use **Session source / medium**,
**Session campaign**, and **Session manual ad content** in Traffic acquisition.

| Network or method | Share code | Manual code | Source / medium | Content |
| --- | --- | --- | --- | --- |
| LinkedIn | `7k` | `q4` | `linkedin / social` | `share_button` or `manual_post` |
| X | `9v` | `m2` | `twitter / social` | `share_button` or `manual_post` |
| Facebook | `3j` | `w8` | `facebook / social` | `share_button` or `manual_post` |
| Bluesky | `6p` | `h5` | `bluesky / social` | `share_button` or `manual_post` |
| Native share | `c9` | | `unknown / share` | `native_share` |
| Clipboard | `n7` | | `unknown / share` | `copy_link` |

A valid explicit UTM takes precedence over the compact campaign as a whole. An unknown
code is ignored. The canonical article stays query-free, and the landing page decodes the
code without redirecting. Consent and INTERNAL suppression follow the existing GA rules.
Maintain the decoder codebook in the analytics bootstrap in `src/index.html` and the
outbound subset in `article-share.ts`. Preserve old code meanings when adding new codes.

### Manual promotion links

| Network | Flex | Bot Herder |
| --- | --- | --- |
| LinkedIn | https://djamespoer.com/blognostisphere/flex?r=q4 | https://djamespoer.com/blognostisphere/honey-should-i-add-bot-herder-to-my-resume?r=q4 |
| X | https://djamespoer.com/blognostisphere/flex?r=m2 | https://djamespoer.com/blognostisphere/honey-should-i-add-bot-herder-to-my-resume?r=m2 |
| Facebook | https://djamespoer.com/blognostisphere/flex?r=w8 | https://djamespoer.com/blognostisphere/honey-should-i-add-bot-herder-to-my-resume?r=w8 |
| Bluesky | https://djamespoer.com/blognostisphere/flex?r=h5 | https://djamespoer.com/blognostisphere/honey-should-i-add-bot-herder-to-my-resume?r=h5 |
