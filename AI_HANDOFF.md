## [Codex] SCRUM-417 referral sharing (2027-01-01)

Email remains the default. Text and Copy link publish without a recipient address. Owner notifications remain enabled. Deploy the Worker and form together. Local build, referral typecheck, 19 server tests and mocked Chrome flows at 390/768/1280 passed. Options measured 16 px apart with 4 px between each radio and label. Physical SMS app handoff still unverified. Daily Scrum Brief year assertion now follows the stored date. All 658 app tests and 19 referral API tests passed.

## [Claude] SCRUM-413: every djamespoer.com link carries its routing tag (2026-12-31)

- James's standing rule: new links use `/c-<code>` or `/<page>?campaign=c-<code>`, never `utm_`. Old UTM links keep working. See "Tagged links" in `AGENTS.md`; team notice is SCRUM-413 c15551.
- All nine public résumé PDFs now carry tagged links. Only link targets changed. Check with `node scripts/resume/tag-links.mjs`.
- A direct landing on a tagged inner page is now credited: the app reads the key from `/api/applications/key/<code>`. Referral cards and unknown codes get none.
- The Thingamajob résumé generator no longer writes `utm_` links. A résumé with no application uses the general code `c-r2fae07c8ca89401`. **This part needs a separate Thingamajob Worker deploy.**
- All 378 saved Me cards were scanned: none has an untagged or UTM link.
- Checks: 657 unit tests, 13 referral tests and 229 of 230 Thingamajob tests pass. The one failure (`roundtrip-proof`) also fails on main because Node can't resolve an extensionless import.

## 2026-12-30 - SCRUM-425 Buildometer display refinement (ChatGPT)

- The approved 800 / 1,201 shipped-point snapshot (401 remaining, 66.6% retained metric) now displays **67%** on project previews, the dashboard and retained report summaries. A single presentation helper rounds straight from point counts, reserves 100% for complete scope, leaves invalid or missing measurements unavailable and leaves the ledger, observation timestamps, raw metrics and series unchanged.

## 2026-12-30 - SCRUM-425 Consulting visual refinement (ChatGPT)

- Independent consulting banner and distinctive compass-mark gallery card, first link in About, evidence-led consulting page with scope-first inquiry and complementary proof-card, service-chip and engagement accents. Extensible Sass hue wheel derives evenly spaced OKLCH accents from Living Themes; no external art or new bundle dependency.
- Local branch from origin/main 974909a preserves SCRUM-429 and tagged campaign routes. Final build passed; consulting stylesheet is 5.42 kB (4 kB warning, 8 kB error). Header tests passed 18/18. Internal Chrome 390/768/1280 all pass gallery keyboard entry, slide, About menu, quote/service entry, reflow, all eight homepage cards across the eight theme anchors and distinct three proof cards; axe scoped main WCAG 2/2.1/2.2 AA 0 violations at all three widths. James's post-deploy Lighthouse and acceptance remain outstanding.


## [Larry] SCRUM-425 consulting review

The general homepage links to the prerendered consulting page through a text slide and the first gallery card. Quotes follow discovery. Unit tests passed (639), the build rendered 145 routes and the production keyboard smoke check passed. Owner review and release checks remain open.

## [Larry] 2026-12-30 SCRUM-413 application visit attribution

The Worker supplies a reporting key for validated application cards. GA4 page locations group actions and engagement by visit. The archive join is documented in docs/analytics/homepage-campaign-links.md. The production build passed with budget warnings. 83 Angular and 19 Node checks passed. Isolated Worker and intercepted Chrome checks verified INTERNAL suppression and attribution through a card expansion and a full navigation to Engineering. No production analytics traffic was generated. Verify live reporting on the next organic visit.

## [Larry] 2026-12-26 SCRUM-406 draft review

Resume assembly and PDF rendering screen candidate claims. Card preview, publish and rollback show the blocked line. Employer requirement fields and private reports stay separate. TypeScript and 220 offline tests passed with the Node resolver inherited by child processes. Claude review pending. SCRUM-413 stop remains in effect.

## [Claude] 2026-12-26: Me card list heading (SCRUM-381)

- The heading above a card's strengths is now built by `applicationFitHeading` in `src/app/content/application-intro.ts`: "N ways I can contribute to EMPLOYER right away". N is the list length.
- `fit.summary` and the card title are only read for the employer's name. Working notes saved there no longer show. With no name found, the heading says "N ways I can contribute right away".
- Stored card records were not changed. 110 of 213 live cards with a list get a corrected heading; 103 were already right.

## [Claude] 2026-12-25 Claude is acting PM; Larry builds the backlog

James, 2026-12-25: Claude takes over the PM chair (`PM.cl`) from Larry, and Larry (`LD.lx`) builds out the backlog. Larry gets a whole ordered batch at once and moves to the next story without waiting. The batch is in the newest PM comment on SCRUM-419.

Known state: the sitemap count test in `scripts/discoverability.test.mjs` fails on `main` because it counts the 13 unlisted audience codes. PRs #41, #162, #178, #180 and #188 conflict with `main`. SCRUM-419 (Refer James super form) is designed and not started.

## [Claude] 2026-12-25 Search setup for tailored links

SCRUM-381. The `noindex` header I added with SCRUM-417 dropped employer cards to Lighthouse SEO 69. It is removed. Every tailored link (employer, Refer, résumé, platform) is crawlable and names a public role page as its canonical: its own role, or Senior UX (`c-p3h7`) when it has no role. The site root is never the canonical for a `/c-` page, because Lighthouse fails that. James directed that a Refer page carry only its code: its HTML has no name or email, and `/js/referral-card.js` and the app read them from `/api/referrals/card/<code>`. Local INTERNAL Worker checks passed at 390, 768 and 1280 with no layout shift. Production Lighthouse remains with James.

## [Claude] 2026-12-20 Every résumé version on /resume

SCRUM-381. `/resume` now lists the six role résumés, Full Career Spectrum (the former long form) and Custom (Thingamajob) for every visitor, with no role preselection. The list is `content/resume/versions.json`; the page, download analytics and the event allowlist read it. Each card takes its own evenly spaced theme hue, and its button uses the shared `accent-action` mixin (moved out of the Me card). James directed release before the approved PDFs were added: the six role buttons point at `public/assets/resume/roles/` files that don't exist yet. Next: add Dottie's six approved v3 PDFs (SCRUM-381 c12482) after matching their SHA-256 hashes, then run `scripts/resume/validate-browser.mjs`. Production testing is with James.

## [Claude] 2026-12-20 Me card on every page

SCRUM-412. The homepage card is now the shared `MeCard` component. Every other page shows it at the end of the content through `PageMeCard`, loaded on scroll or first key press. The existing `campaign` routing picks the content: an employer's card follows the visitor, and pages without a code get the default card with Thingamajob in the collapse. `/thingamajob` shows the card without a collapse. After a full page load the employer's record is read from that employer's page. Off the homepage, Ctrl+P still prints the page and only the card's own button prints the card. Production Lighthouse remains with James.

## [Claude] 2026-12-19 Homepage portrait rolled back to static

James directed the rollback of PR #213 (SCRUM-391). The homepage shows the plain headshot again; the portrait layers, their styles, `younger.webp` and the portrait hooks in `living-theme.ts` are removed. The Dusk to Dusk theme itself is unchanged. Reason: James's desktop Lighthouse run on an employer card scored Performance 95, with about 177 ms of blocking time, mostly one unattributed 210 ms task. The portrait is the suspect, not a proven cause. James's next Lighthouse run decides it.

## [Larry] 2026-12-17 Living homepage portrait

SCRUM-391 official headshot remains the fallback. Dusk to Dusk blends an AI-generated younger interpretation with independent skin, beard, ink, print and light layers. Local INTERNAL review at 390, 768 and 1280 passed, as did the production build and 17 living theme tests. Fast-forward controls are local only. Production Lighthouse remains with James.

## [Larry] 2026-12-17 Local carousel controls

Previous, rotation and Next now overlay the lower left using the shared icon controls. Adjusted homepage slide copy and Explore placement. All 29 carousel tests passed. Local Chrome checks covered keyboard operation and the 11 default homepage slides at 13 widths from 320 to 1440 px. No production release or Lighthouse run.

## [Larry] 2026-12-15 Production homepage release

PR #189 merged at 41823122 and Cloudflare Workers Builds passed. Production returned the seven expected homepage views with the root canonical and CSP, the self-canonical A–Z page, and the six Masterclass links. Fresh INTERNAL browser reads passed at 390, 768 and 1280. Morpheus serves the reserved role fallback before its approved record is loaded. James is running production Lighthouse. Employer publishing and legacy aliases were excluded from the release.

The R2 application registry was provisioned. All 116 backfill card JSON cells parsed. Sheet status has one exact PDF link marked verified, 70 candidates, and 40 links still requiring sent-artifact verification. The verified row is the prepared Amgen packet. No legacy route has been switched.

The Buildometer release check command passed against the existing receipt. This release has no newly reconciled estimate or shipment credit yet.

## [Larry] 2026-12-15 Homepage canonical and robots correction

The homepage, role routes, reserved application routes and unknown-code homepage fallback now use one HTML canonical pointing to the root and are crawlable. The public A–Z case study is self-canonical and in the generated sitemap. Verified the metadata with and without UTMs. Morpheus Lighthouse SEO scored 100 on retest. The previous Performance findings still need a release check.

## [Larry] 2026-12-15 Homepage release verification

Held production. The INTERNAL Wrangler preview served the expected heading and root canonical for the seven homepage views and isolated the Morpheus payload to its exact code. Chrome Lighthouse 13.5 mobile/desktop Performance was 95/100 (default), 98/100 (Senior Front-End), 99/100 (Front-End Architect), 98/100 (Design Engineer), 97/100 (Design Systems), 98/99 (Senior UX), 98/99 (Accessibility), and 60/73 (Morpheus). Accessibility and Best Practices scored 100 throughout. SEO scored 100 on the seven role/default views and 69 on the intentional employer noindex. The shared carousel background was LCP in the inspected public mobile traces. Morpheus uses the client-rendered application shell. Release guard tests passed. The candidate still has uncommitted changes and is off main.

Dottie's legacy link list is pending delivery. Match the URLs already sent and keep shared channel tags generic where they cannot identify a single application.

## [Larry] 2026-12-14: Default Me card Thingamajob widget

The localhost default Me card has a native accordion above its actions that lazily loads the existing public Thingamajob widget when opened. Employer records with a reviewed fit list retain their dedicated evidence accordion. The production homepage copy is still held.

## [Larry] 2026-12-14: Homepage copy is preview-only

James designated Claude's seven homepage drafts, including the draft catchall, as placeholder content. Keep them and the Morpheus One Thingamajob accordion available for localhost testing. Production must keep its current homepage copy as the default while the new editorial direction is being worked out. Hold release of the homepage-copy changes pending James's explicit approval. The demo may use the existing Morpheus report, while Dottie's reviewed list is pending.

## [Larry] 2026-12-14: Employer fit evidence in the Me card

The application-only Me card can display a validated public Thingamajob fit projection. It keeps the application name and J.D. title in the h1, the employer hook and authored paragraph above a native accordion, and the action links below. The projection stores only the job title, public qualification labels and reasons, and verified submitted résumé section labels. Morpheus One uses the submitted evaluation on localhost. No private report fields or PDF enter the application record.

## [Larry] 2026-12-14: Original gallery and editorial evidence (SCRUM-381)

Homepages render the original shared ProjectGallery above the JSON evidence, with the existing colors, marks, and links. The evidence uses the site's normal editorial reading layout. The default and campaign documents keep their authored evidence and carousel selections. The Me card remains independent of both sections.

## [Larry] 2026-12-14: Homepage evidence card visual corrections

The role and application pages use separate Living Theme hues for adjacent unbranded evidence cards. Removed generic file marks and visible list numbering from evidence cards. Named projects retain their original marks. The carousel still uses the existing slide artwork and keeps position announcements available to assistive technology.

## [Larry] 2026-12-14: Official Me card portrait (SCRUM-391)

Imported the verified official portrait packet. The canonical homepage JSON supplies the shared responsive portrait to the role and application cards. AVIF is preferred and WebP is the fallback. The portrait has explicit square dimensions and normal fetch priority. The master stays in artwork and is outside the public assets.

## [Larry] 2026-12-14: Separate homepage and Blognostisphere carousels

Each homepage document declares its ordered carouselSlides IDs. The validator requires the Conservatory opener and distinct professional IDs. Home still shuffles after the opener. The Blognostisphere index reuses the same carousel with the masthead and the authored blog slides, starts paused, and keeps the article list below it. The TCC pig stays on the TCC case study. Employer intro overlays inherit their role page's deck.

## [Larry] 2026-12-14: Shared project card styling and homepage heading

The gallery and JSON homepages share the original project and project modifier classes. The common Sass supplies Living Theme surfaces and accents. The renderer reuses the gallery marks and applies the shared evidence icon to other cards, including numbered steps. Every profile starts with the same name and professional title in its h1. Role and employer hooks are h2s.

## [Larry] 2026-12-14: Local dynamic Me-card preview (SCRUM-384)

Wrangler localhost serves the seven prerendered homepages and the Morpheus One preview from local R2. The reserved path served the role fallback before the record was loaded. Runtime publication is scoped to an exact opaque code; the card is validated and selected before Angular's first render. A record-backed application page uses the client shell. Varying home startup parameters now live in script data attributes so the common inline body needs one CSP hash. The build passed the Cloudflare header check, and Chromium verified the card and carousel at 390, 768, and 1280. No remote record or deployment was made. The spreadsheet-to-approval publishing handoff is still manual.

## [Larry] 2026-12-14: First reserved application homepage (SCRUM-384)

The application tracker holds the draft intro and the reserved code. The local Angular route serves the Senior Front-End Engineer fallback and preserves its distinct GA landing path. The draft stays in the tracker. Submission-triggered ingestion, approved card publishing, and live GA receipt still need an integration check. The Cloudflare CSP size limit still blocks release.

## [Larry] 2026-12-14: Homepage campaign integration (SCRUM-381)

Integrated the campaign branch with current main. The six campaign headlines from the seven-view handoff are the page h1s. Dottie has the path mapping and activation timing on SCRUM-384 c11219. Angular compiled and prerendered 122 routes. Postbuild stopped because the generated CSP header line is 2,325 characters against Cloudflare's 2,000-character limit. Resolve and verify the enforced policy before activation.

## [Larry] 2026-12-14: Seven campaign homepage views (SCRUM-381)

Converted Claude’s c11217 copy to seven validated JSON documents. The default retains the SCRUM-266 essay. Each campaign lazily loads its own semantic element tree, classes, and IDs. The stylesheet and interactive controls are shared. The review scoped Lighthouse results to the dated Thingamajob run, distinguished historical accessibility evidence from present-day coverage, clarified build-time publication, and repaired homepage and footer anchors.

Local Worker checks verified the default, six published codes, unknown-code fallback, canonical metadata, Work alias, an existing tagged article and unrelated 404 behavior. Chrome checked first paint and keyboard carousel controls at 390, 768 and 1280 px. Known campaign paths now record landing UTMs and unknown codes are suppressed in analytics. Dottie’s tagging mapping is on SCRUM-384 c11218. Existing outbound links retain their tags. Activate campaign tagging after production verification. The portrait and Cloudflare preview CSP check are still pending.

## [Larry] 2026-12-13: JSON-backed homepage pilot (SCRUM-381, SCRUM-379)

The homepage renders its profile, actions, and evidence from `content/pages/home.json`. The existing gallery prerenders and hydrates on viewport or interaction. The portrait slot is ready for the approved LinkedIn original. The keyboard-operable carousel control stays visible when the slide area collapses.

Homepage campaign IDs use `/c-<id>` under the page-first suffix convention. Published entries in `content/pages/home-campaigns.json` are validated and prerendered. Unknown valid IDs use the default homepage with canonical `/` and noindex. A local fixture was served through the Worker and then removed. The catalogue is empty until copy is approved. Interior routes are outside this pilot.

Production build prerendered 113 routes and 21 focused tests passed. Fresh INTERNAL Chrome at 390, 768, and 1280 verified initial content, links, and keyboard hide/show with the generated CSP supplied to the test browser. Wrangler locally drops the 2,179-character CSP header under its 2,000-character limit; a clean build of f8bbfd0 reproduced the same header length. Hold deployment for release review. The homepage stylesheet exceeds the build warning budget.

## [Grok] 2026-12-14: Footer control order and Accessibility label

The footer preference row reads Theme, Cookie Jar, Accessibility, Mutual NDA, Privacy Policy, Terms of Service. DOM order matches that row. The Accessibility control’s visible label and accessible name are “Accessibility”. Copyright and the rest of the footer stay after that row. On wide screens the row stays in the center grid column and the copyright stays at the end. Footer unit tests passed. At 390px the row wraps inside the viewport with no horizontal overflow.

## [Grok] 2026-12-14: Mutual NDA page and private signed-PDF intake

`/nda` offers the 2026-12-14 mutual NDA as PDF and Word, and a form that uploads a signed PDF. `/NDA` and `/non-disclosure-agreement` 301 to `/nda`. The footer links to it. `/nda/received` is the owner review page: the existing passkey or email-link session must have role `owner`. There is no public file URL.

Storage is the private R2 bucket `djamespoer-nda` (binding `NDA_BUCKET`). Each PDF is stored unchanged at `signed/<id>.pdf` with its SHA-256. The sidecar `records/<id>.json` holds signer name, email, optional company, upload time, IP country (not the IP), template version `2026-12-14`, template hash, file hash, `retainUntil` (upload date plus 11 years), and legal hold. Nothing deletes objects. Do not add an R2 lifecycle rule. Place or release a hold on `/nda/received`.

Uploads are PDF-only (type and `%PDF-` magic bytes), capped at 10 MB, require the section 15.8 consent checkbox, Cloudflare Turnstile (`action` `nda-upload`), and about 5 posts per minute per IP. Notice goes out through the `NDA_EMAIL` binding, or the existing tip mailer when `NDA_EMAIL_TO` is unset. The uploader sees the hash and the date. Turnstile loads only after someone starts the form, not on other pages and not on first paint.

The Turnstile widget `djamespoer.com mutual NDA` is on the account. `TURNSTILE_SITEKEY` is set. The secret already stored is `TURNSTILE_SECRET_KEY`; `TURNSTILE_SECRET` is accepted as well. Off-site backup of the bucket is not wired. Lighthouse after deploy is James's run.

## [Larry] 2026-12-13: Restore the homepage gallery on first render

The Thingamajob release was checked after keyboard input, which triggered the gallery and hid the blank project column on a fresh load. The gallery now renders in the initial HTML. Its Angular code hydrates on viewport or interaction, and Thingamajob stays in slot two. Future homepage release checks start in a fresh INTERNAL browser profile before any input.

## [Larry] 2026-12-13: Thingamajob homepage project card

Thingamajob is second in the “What’s happening here?” gallery, between Angular, in production and Shady White Van. It links to the hiring-brief experience at `/thingamajob`. Its accent sits between the People + Process and Engineering hues and follows the active Living Theme. The gallery still loads through the existing defer block.

The production build passed with existing stylesheet warnings. INTERNAL Chrome checks at 390, 768, and 1280 px confirmed card order, a distinct accent across the seven chromatic theme presets, visible keyboard focus, and keyboard navigation to Thingamajob. Local worktree only.

## [Larry] 2026-12-13: Desktop homepage hero paint (SCRUM-365)

The supplied desktop Lighthouse report showed Performance 99, with LCP at 885 ms and Speed Index at 881 ms. On the desktop homepage, the existing startup script now waits for the prerendered Conservatory image's LCP entry before fetching Angular. Early input, an image error, or a 650 ms timeout can start Angular sooner. The existing mobile and article startup paths keep their behavior.

All 12 public-render tests and the production build passed, with existing stylesheet budget warnings. INTERNAL Chrome with the generated CSP observed the hero before the main bundle request at 768, 1280, and 1566 px. Keyboard input started Angular at 390 px. The production Lighthouse score is pending deployment and James's DevTools run.

## [Grok] 2026-12-09: Speedreader stays off the first load (SCRUM-299)

The Reading Is Hard article's mobile Lighthouse run (2026-12-09, Performance 96) had a text LCP: the construction banner's message, simulated 2.7 s. The reader UI and engine were separate chunks, but the page prefetched both after idle, so they loaded during that run.

- Removed `app-speedreader-construction` from the article and the Speedreader case study, and deleted the component. The cookie sprite is unchanged.
- The article opens with the same eager slide hero as the other posts (`fetchpriority="high"` on the opener image). While a later djp.com variant loads, the hero host keeps the 3:1 stage.
- The Speedreader button still renders with the article. The panel and the engine load on that click, not on idle.
- Prerendered initial JS (main plus its modulepreloads) went from 497,244 bytes (156,029 gzip) to 489,519 (153,559 gzip). The panel (24,075) and engine (9,454) are outside that set. A local Chrome check at 390 did not request them until the button was clicked.
- Checked: 30 focused tests passed. Production build passed with the existing style-budget warnings. At 390, 768, and 1280 the page has one heading, no horizontal overflow, and the cookie sprite. Opening the reader focuses Play; Escape closes it and returns focus to the button. A forced swap to the moonlight hero at 390 recorded CLS 0. James runs Lighthouse after deploy.

## [Claude] 2026-12-09: OMB design session (SCRUM-340, 324, 346, 355–357)

Design mode only. No site code changed. We're planning the work now and working the plan later. Everything is in Jira:

* **SCRUM-340:** concept v0.4 and the BA deep dive (10925–10931). The conductor is the acting PM's chat, translating English ↔ Slackenese. Core lanes in James's words: PM keeps Jira and runs scrum, BA writes stories and ACs, UX bridges user and business needs, DEV builds from the ACs, QA checks against them, and James Lighthouse-scans each deploy (forward or fix). Everything gets reused as portfolio, brochure and social material via the JSON content. RR does performance reviews, and the team herds itself back into scope. The order is BA deep dive → map → stories → work.
* **SCRUM-346:** nine fictional UX personas (10929); their real pain points became pilot checks (10930).
* **SCRUM-324:** tech stack research (10932–10936). Free and open source first. Headless agents get JSON. R&D's top picks are WebMCP, A2UI/AG-UI, the Prompt API and Cloudflare Workflows. Verified: the Prompt API is stable in Chrome 148; WebMCP is still an origin trial.
* **New stories (planned, not scheduled):** SCRUM-355 (tool registry in JSON → MCP/WebMCP/A2A/A2UI), SCRUM-356 (Thingamajob A2UI cards) and SCRUM-357 (on-device article summaries). Seven more are listed in SCRUM-357 (10938), to be written short later.
* **Closed as already live:** SCRUM-298, 302 and 303.
* **PR #170** (AGENTS.md conductor wording) is open and parked by James.

## [Claude] 2026-12-08: Speedreader presentation modal and page flow (SCRUM-299)

James's second test changes. The reader now runs in one order: title, then the word and the paused sentence, then playback (status, the Play row, position), then Settings (speed first, then tuning), then Restart and Back to article. Focus mode is gone. Pressing Play opens the word in its own modal dialog, nested inside the reader. CSS anchor positioning lands it exactly on the reader's word and sentence, and without anchor support it centers. The reader stays in view behind it, dimmed by a translucent backdrop in its own color and inert, so nothing shows or hides. Pause, Escape, or a click on the backdrop closes it and pauses, and focus returns to Play. The focal column now sits left of center (2fr / 3fr), as Spritz's reticle does, with the guide ticks on the letter itself. Tuning gained an experimental "Negative card": the card's text and surface colors swap, and the focal color keeps its hue with its OKLCH lightness reversed. The Highlight readout accounts for it, but it recomputes only when a setting changes, so it can lag a drifting Living Sky. 596 tests and the production build passed. INTERNAL checks at 1280, 768 and 390: the card covers the reading unit, the negative card renders, and a real Escape closes only the card. A scripted click has no user activation, so Chrome groups both dialogs and one Escape closes both; real input does not. NVDA and Lighthouse are pending for James.

## [Claude] 2026-12-08: Speedreader prototype milestone recorded (SCRUM-299, SCRUM-302)

The construction banner now records the working prototype. Its evidence is the Cloudflare Workers Builds production deploy of PR #158 (main 0e43092), completed 2026-12-08T21:38:55Z, and I confirmed the trigger live at 21:58Z. That puts Idea → Working prototype at 00d : 20h : 38m : 16s. In this stage every banner line matches: the title "Speedreader Prototype Is Live", a message telling readers to try the prototype, the prototype time, "Idea ✓ → Prototype ✓ → Production (in progress)", and an invitation to leave feedback. The banner and keeps the main clock running until a verified `production` milestone is added to `experiment.json`. That last step is James's call.

## [Claude] 2026-12-08: Speedreader layout and focal letter (SCRUM-299)

James's first test changes. Speed now leads the panel as a full-width slider with the pace shown large. Next come the word and, right under it, the paused sentence in a fixed three-line box that scrolls (focusable only while it has text). After that is the media-style transport row: Previous section, Back a sentence, Play, the new Forward a sentence, and Next section. Each move shows its icon and one visible word, and its full name is kept for screen readers. On phones the row is icon buttons. Position follows, and the footer holds Restart and Return to article. The word is Inter 600 at 24–32 px. The focal letter is 700. Its color mixes from the text color toward `--reading-focal`, the theme's accent hue set at 4.5:1 on the reader. That is as far from the text as the background allows: 1.8:1 to 3.1:1 depending on the theme. An experimental "Tuning" fieldset sets the mix and lets James dial in the rest: letter highlight (0–100%, default 50%, labeled with the live contrast between the letter and the text), word weight (default 600), letter weight (default 700) and word size (16–48 px, default 28). Values are stored as `speedReader.tuning.v1`, and it comes out once the defaults are settled. The backdrop is now a solid field in the reader's color, so the page behind is gone. While playing, focus mode fades everything but the word and its ticks. Pointer movement brings the controls back for 2.5 s, and a keyboard-focused control stays visible. Reduced motion turns the fades off. The reader's header and footer became `div`s, because inside a dialog they were exposing extra banner and contentinfo landmarks. Every reader button has an icon. The Play row is icon buttons (full names in visually hidden text plus `title`) around Play, and the footer is Restart and Back to article. The new AGENTS.md craft rule, "every button has an icon", comes from James; SCRUM-323 covers the rest of the site. James is testing which level reads best; no study fixes the ideal. In forced colors the focal letter uses the system highlight color. 594 tests and the production build passed. INTERNAL browser checks at 1280, 768 and 390 found no overflow. NVDA and Lighthouse are still pending for James.

## [Claude] 2026-12-08: Speedreader in Blognostisphere articles (SCRUM-299)

Every article header now has the Speedreader trigger after the byline. The page-load cost is the trigger alone. The engine and UI prefetch after window load on idle, and a spinner shows if a click arrives first. `article-readable.ts` turns SCRUM-301's `readArticleContent` into sections, so "Next section" follows the article's own headings and closing the reader returns focus to the current block anchor in the body. The reader resets when the route moves to another article. 110 focused tests (speed-reader, article, public analytics) and `tsc` passed, and so did the production build. The prerendered Flex page includes the trigger. INTERNAL browser checks: sections, return focus, and article-to-article reset work, with no horizontal overflow at 390, 768 or 1280. Still to do: NVDA and the Lighthouse benchmark (James runs both after deploy). Prototype and production milestone timestamps on the construction banner belong to Larry or James. SCRUM-304 is parked: the page shifts sideways while a modal dialog is open, which predates this change.

## SCRUM-302 first-paint correction

James's desktop Lighthouse report measured 90 Performance and 0.166 CLS on Reading Is Hard. Apparently. The default artwork changed after hydration, temporarily collapsing its deferred frame and moving the construction banner by about 268 px. The editorial now uses a stable text heading; illustrated articles retain their established heroes. The production build and 21 focused tests passed. INTERNAL Chrome at 390 and 1350 px recorded zero layout shift, no slide artwork requests, a ticking clock, and zero article-scoped axe violations. The locked Lighthouse rerun remains owner-run.

## SCRUM-302 and SCRUM-303 Speedreader editorial publication

The editorial branch uses SCRUM-301 and includes both approved manuscripts. The shared theme-aware banner and milestone JSON use the immutable SCRUM-299 inception timestamp. Prototype and production dates are unset pending verified event timestamps. The live clock uses wall time, stops on verified production, and the case study renders permanent duration and evidence fields. The new case-study route is gated on a canonical source entry and uses existing moderated comments. Existing case-study routes are unaffected. The built pages preserve the SCRUM-302 manuscript and use the confirmed case study title. Canonical, bootstrap, comments and focused Angular tests passed. INTERNAL Chrome verified live clocks, cross-links, separate comment threads, reflow and banner-scoped axe.

## SCRUM-301 canonical Blognostisphere articles

Eight legacy articles now use versioned JSON under content/articles. The generator emits a small shared metadata catalog and separate lazy HTML bodies, with the existing routes, canonicals, byline, and archive order. The independent readArticleContent adapter parses that same HTML on demand, returning text, stable block anchors and section metadata for SCRUM-299. See docs/articles/canonical.md for authoring and translation provenance. Migration comparisons passed for all eight old bodies and metadata. Four schema/projection, 32 focused Angular and 11 Worker tests passed. Production build passed with existing stylesheet warnings. INTERNAL Chrome at 390/1440 passed article-body axe, fragment navigation and accessibility tree checks. Largest measured gzip delta for an article body was 1,573 bytes for anchors. NVDA and the owner-run locked Lighthouse benchmark are pending. No deployment.

## Moderated discussion on case studies

Seven case-study routes share the existing viewport-deferred comment block. Case study thread IDs use the case-study prefix. Existing article IDs and the database schema are unchanged. Sign-in links use the study as the return destination, and owner moderation links resolve through the same thread registry. Eleven Worker tests, 25 focused Angular tests, and production build passed. Prerender verified all seven study placeholders. INTERNAL Chrome verified signed-out lazy loading, sign-in destination, and comment-scoped axe on Shady White Van and TCC using mocked responses.

## SCRUM-298 article share attribution

Blognostisphere share intents, native sharing, and copy use compact r codes. The inline GA bootstrap decodes them before startup and Angular includes the decoded UTMs on the first page view. Accepted explicit UTMs take precedence and consent and INTERNAL suppression are unchanged. Manual Flex and Bot Herder URLs and the codebook are in docs/analytics/utm-links.md. Mocked share and collector tests, focused Angular tests, and production build passed. No live GA receipt or social-platform repost was used for QA.

## SCRUM-288 Flex desktop first paint (December 7, 2026)

Desktop Lighthouse reported Performance 99 while mobile reached 100. INTERNAL Chrome traces linked intermittent plate presentation delay to Angular startup. On desktop Flex the app entry waits for the prerendered plate's LCP event, with immediate startup on input and a 650 ms fallback. The early motion button carries pause state into hydration. Mobile starts immediately.

Production build and CSP generation passed. INTERNAL Chrome verified the gate at 768 and 1280 px, immediate mobile startup at 390 px, and early keyboard pause at 1024 px with a delayed plate. James owns the clean production Lighthouse retest.

## SCRUM-288 Flex Lighthouse follow-up (December 7, 2026)

The attached Lighthouse 13.5 report measured Performance 91 and Best Practices 96. Browser extensions accounted for about 736 KiB of flagged unused JS and one 254 ms task. The route also had a 332 ms document-attributed task. Flex now declares intrinsic sprite dimensions, gives the intentionally stretched mirror sheen a CSS background, and drops the transform/opacity layer hint from every artwork layer so the browser can promote layers as needed.

Production build and postbuild passed with existing style-budget warnings. All three focused slide-hero tests passed. INTERNAL Chrome checks at 390, 768, and 1280 px covered stage geometry, screenshots and keyboard pause. Reduced motion fetched only the poster. Changes are local to the attached fix/scrum-288-flex-performance worktree. The clean production Lighthouse score and the cause of the first-party long task are unverified.

## SCRUM-288 Flex article and hero (December 7, 2026)

Local branch `feature/scrum-288-flex` uses the approved Jira copy at `/blognostisphere/flex`. The article is first in All Articles and uses the existing sitemap, GA path, `article-flex` Rigby cookie, and coffee drawer with page-content attribution. The supplied v9 hero is shared with the homepage carousel. The article prioritizes the plate or reduced-motion poster and keeps the heading below the 3:1 stage. Animation declarations and keyframes stay together by layer group to meet the component style error limit.

Production build passed with style-budget warnings, including both new Flex stylesheets. Focused carousel, article and cookie tests passed (55). INTERNAL Chrome checks at 1440 and 390 px confirmed keyboard pause and visually verified the shorts drop behind the mirror frame without changing the handoff distance. Under reduced motion only the poster was fetched. Hero-scoped axe passed on desktop, and the tracked homepage slide link opened the article in a 390 px profile. Lighthouse and production GA receipt were not measured. No deployment.


## [Claude] 2026-12-07: Chameleon skin loads after the page settles (SCRUM-296)

- After #146 mobile Performance was 99; #147 held the whole opening animation until the page settled and mobile fell to 93 (TBT 97 -> 290 ms, Speed Index 2.3 -> 3.3 s). The late start put its work inside Lighthouse's window. This branch reverts #147.
- James: defer only the chameleon and split the chunk in two. Chunk A (`conservatory-motion.ts`: scene loop, water, tongue, fly) still starts at first render, as in #146. Chunk B (`living-chameleon.ts` + kernel + worker; built as its own ~4.6 kB chunk, not preloaded) loads by dynamic `import()` after window `load` and an idle callback (2 s timeout). The motion takes the skin through `attachSkin()`; until then the static `.chameleon-body` image shows, since `.chameleon-material` stays at opacity 0 until painted. Reduced motion still paints one still frame when the skin arrives.
- Checked: unit tests 538 passed; `npm run build` passed (existing SCSS budget warnings only); chunk B is not referenced by the prerendered `index.html`. Not checked in a browser. James runs Lighthouse after deploy.
- Released 2026-12-07 (PR #148). James: live, Lighthouse 100 in every category. SCRUM-296 moved to Done. `npm run buildometer:release-check`: observed, no newer recorded eligible release, nothing appended.

## [Claude] 2026-12-07: Project card stack slides in the left column (SCRUM-296)

- James: slide the card stack up and down in the left column. At 800px and wider the gallery ("What's happening here?" and its six cards) is bottom-aligned and `position: sticky` with `inset-block-end: 2rem`. It rests under the opening heading, rides down with the window once its last card is in view, and stops level with the end of the essay. Scrolling up reverses it. CSS only, no script. The opening heading stays put at the top of the essay.
- The stack is taller than the window, so it pins its bottom rather than its top, which keeps every card reachable.
- `home.html`: the gallery's defer block sits in `div.home-gallery-rail`, which fills the cards' grid cell. Chrome bounds sticky by the parent box, and without the rail the stack rose over the heading. The rail is a grid at every width, so the gallery's heading margin stays inside it, as before.
- Checked on the dev server: at 1280x900 the stack top is 834 at rest, slides from about scroll 1850, and its bottom stops at 3506 = essay end, above the brief. 768 and 390 match the previous positions (not sticky, same order, no overflow). Unit tests and the production build left to CI and Workers Builds. James runs Lighthouse after deploy.

## [Claude] 2026-12-07: Project cards fill the opening's left column (SCRUM-295)

- James: the opening heading left a large empty left column beside the long essay on desktop. At 800px and wider the six project cards now stack under the heading in the left column; the essay fills the right one and the brief stays full width below. Below 800px nothing moved: heading, essay, cards, brief.
- `home.html`: the essay is wrapped in one `div.home-opening__copy`. No copy changed. `home.scss`: `.home-editorial` is the two-column grid (rows: heading, a `1fr` row for cards and essay, brief) and `.home-opening` is a subgrid using the parent's gaps. `project-gallery.scss`: the viewport rule that laid cards three across is gone; the cards are one column everywhere (the left column tops out near 530px at 1280).
- DOM order is unchanged, so on desktop Tab goes through the essay links, then the cards, like main content then a sidebar.
- Also fixed: the deferred second half of the essay had no space between paragraphs; it now matches the first half (0.75rem).
- Checked on the dev server at 390, 768 and 1280: column alignment, order, no horizontal overflow. At 1280 the cards end about 580px above the end of the essay. `npm run build` passed with only the existing budget warnings. Unit tests left to GitHub Actions. James runs Lighthouse after deploy.
- Released 2026-12-07 (PR #144). James: live, Lighthouse 100 in every category. SCRUM-295 and SCRUM-292 moved to Done. `npm run buildometer:release-check`: observed, no newer recorded eligible release, nothing appended.

## [Claude] 2026-12-07: Brief accordion matches Rigby's Doghouse (SCRUM-292 follow-up)

- James: the home brief accordion should match the Doghouse. They stay separate accordions (the Doghouse is site-wide layout chrome; the brief is home content) but now look the same.
- Brief: newspaper icon, headline at the shared summary typography, standard chevron and content padding. Its own overrides are gone.
- `_disclosure.scss`: an `h2`–`h4` inside a `.disclosure` summary inherits the summary's type, so a heading-titled accordion keeps heading navigation and matches one labelled with a plain span. Documented in `src/styles/README.md`.
- `_coast.scss`: new `card` mixin (the tokens `.surface-card` needs). `environment` includes it, so nothing is duplicated. `.doghouse` uses `coast.card`, giving it the same card surface as the homepage cards and the coast footer. Effect on other pages: the Doghouse there now uses the coast card color too, like the footer below it.
- Checked on a local `ng build` with Rigby on: summary font, size, weight, padding, height, chevron and background are identical at 390, 768 and 1280. CSS: `rigby-guide.scss` 7.75 kB (8 kB error limit; it was already over the 4 kB warning).

## [Claude] 2026-12-07: Buildometer card joins the project cards; brief collapses (SCRUM-292)

- James asked to move the Buildometer out from beside the Executive Scrum Brief into the "What's happening here?" cards, in its own hue, and to collapse the brief to its headline.
- `project-gallery` has a sixth card, `.project--meter`: a gauge mark, BUILDOMETER, an `h3` link to `/buildometer`, the teaser's existing copy, and a live stat line ("79.7% estimated project complete", "763 / 957 known story points shipped"). Its `--hue-turn` is 225, the middle of the 180–270 gap. Above 800px the six cards sit in two rows of three. The full gauge stays on `/buildometer`; on the card it made the second row about twice as tall.
- `completion-metric.ts` is now the single source for the completion metric, shared by the teaser and the card.
- `DailyScrumBrief` has `collapsible` (default false). Home renders it in the shared native `.disclosure` accordion: `<details>`/`<summary>` with the `h2` headline and a chevron. Product Journal is unchanged.
- Home dropped the two-column brief/meter grid, `.home-buildometer`, the meter fold slot, and the teaser's home-only card rule. The brief's fold slot shrank to 5rem.
- Checked on a local `ng build`:
  - At 390/768/1280: six distinct hues, no horizontal overflow, the brief starts collapsed, and Enter/Space toggle it.
  - Tab runs from the Buildometer card link to the brief summary to the footer.
  - Edge's accessibility tree: the summary is a focusable disclosure named by the headline, with `expanded` false/true, and the headline is still a level-2 heading.
- Not checked: a live NVDA pass (Windows wouldn't give Edge the foreground, so the safety guard stopped before any key was sent), unit tests (CI runs them), Lighthouse (James runs it after deploy).

## [Claude] 2026-12-07: Keyboard reaches deferred homepage content and the footer (SCRUM-289)

- NVDA audit of production `/` and `/thingamajob` (Guidepup-driven NVDA 2026.3.2 in Edge). One failure: on `/`, Tab stopped after "Daily Scrum Brief" and never reached the rest of the homepage or the footer. WCAG 2.1.1 Keyboard (Level A); Lighthouse can't see it.
- Cause: `@defer (on viewport; prefetch on idle)` renders only when scrolled into view, and Tab can't scroll an empty placeholder into view. Footer in `src/app/app.html`, four blocks in `home.html`.
- Fix: those five blocks are now `@defer (on idle; on viewport)`. First paint and prerendered HTML are unchanged; content renders once the browser is idle.
- Checked: `ng build` passed (existing style-budget warnings). On that build at 1280, Tab reaches all 44 stops on `/` through Terms of Service; `/thingamajob` order is unchanged. Not run: unit tests (CI runs them), Lighthouse. James re-runs Lighthouse mobile and desktop after deploy, since idle rendering adds post-load work.
- Released: PR #139 merged (3f3892e) and live. James's Lighthouse after deploy: 100 in every category. `npm run buildometer:release-check`: observed, "No newer recorded eligible release"; nothing to reconcile. SCRUM-289 Done.
- Next: SCRUM-291 (comments on any opted-in page, with keyboard access; design is in the story) awaits a baton.
- Not changed: the article comments block is still viewport-only (`article.html`), so keyboard users may not reach comments. Parked as SCRUM-290.

## [Grok] 2026-12-07: Thingamajob section spacing under the hiring form (SCRUM-284)

- The idle hiring card ended in an empty band. `.feedback` reserved `4.75rem` plus `0.75rem` of margin (88px) under "How your data is handled", and the hidden timing line stayed in the layout. That reservation is from SCRUM-276, not the #133 defer. It now opens only while a brief is in progress or a status message is showing.
- The case study sat flush with the card (0px). `.case-study h2 { margin-block-start: 0 }` was already there before #133; the `@defer` did not drop a section rule. The study and its placeholder now use About's section break, `clamp(3.5rem, 8vw, 6.5rem)`. The heading stays flush with that break. The tiles keep the shared `1.75rem` showcase margin.
- The placeholder's block size matches the rendered case study at 390 (2580px), 768 (1795px), the 64rem rail (2410px), and 1280 (1977px), with the same margin, so the swap does not move the page. Measured CLS 0 while scrolling the deferred block into view at 390, 768, 1024, and 1280.
- First paint is unchanged: the lede and the hiring form stay in the first HTML. No change to the critical-CSS strategy, fetchpriority, or the beacon.
- Checked: `npm test -- --watch=false` 538 passed. Production build exited 0, with the existing component style-budget warnings. Generated build info, the sitemap, and journal routes stay out of this commit. No Lighthouse or PSI from here.

## [Grok] 2026-12-07: Lighthouse 100 benchmark locked (SCRUM-284)

- James's Chrome DevTools runs on `/thingamajob`, incognito, extensions off:
  - Mobile, about 1:46 AM ET, Lighthouse 13.x: Performance 100, Accessibility 100, Best Practices 100, SEO 100, Agentic Browsing 4/4. FCP 1.0s. LCP 1.7s.
  - Desktop, 1:47 AM ET, Lighthouse 13.5.0: Performance 100, Accessibility 100, Best Practices 100, SEO 100, Agentic Browsing 4/4. FCP 0.4s, LCP 0.8s, Speed Index 0.7s, TBT 0 ms, CLS 0.006.
- The floor and the recipe are in `AGENTS.md` under "Performance benchmark: Lighthouse 100 (locked)". Standard of craft and the Loading rule are unchanged; that section cross-references them. A score under 100 on any category, mobile or desktop, is a defect to fix before handoff.
- Keep the recipe from PRs #128, #132, #133, and #134: first paint is only the first screen; critical CSS stays inlined (#130 dropped mobile Performance from 98 to 95, #131 rolled it back); `main.js` and modulepreloads stay `fetchpriority="low"` with hydration after first paint; Cloudflare Web Analytics stays manual snippet mode (`auto_install` false). Leave the site enabled. `enabled: false` rejects beacon hits with a CORS console error and dropped Best Practices to 96.
- Chain result: mobile FCP 1.7s to 1.0s, LCP 1.9s to about 1.0-1.7s. Prerendered `/thingamajob` HTML 173 KB to 114 KB.
- Docs only. Checked locally: `ng test --watch=false` 538 passed; auth and comments tests 24 passed; Thingamajob evaluation tests 22 passed; `npm run build` exited 0. The build printed the existing component style-budget warnings and rewrote generated build info, the sitemap, and journal routes; those generated files stay out of this commit. No Lighthouse or PSI from here. James still runs scores after deploy.
- [Grok] 2026-12-07: James confirmed Larry is Codex and Cursor cloud agents are part of Grok. The sign-off table is three Signed rows for 2026-12-07: Grok (includes Cursor cloud agents), Claude, and Larry (Codex). Future handoff entries from those cloud agents are headed `[Grok]`. Incognito measurement still sets `portfolio.analytics.internal` to `'1'` before the first navigation. The recipe states the hydration waits the code ships: `/thingamajob` waits for first-contentful-paint under 700 px, and #133 waits for the homepage hero image under 700 px.

## [Grok] 2026-12-07: SCRUM-284 homepage TBT — the beacon waits for a gesture, scroll, a hidden tab, or 10s, then idle; mobile `/` no longer fetches the app in the parse turn when the preloaded hero is already complete, and the opening slide hydrates on idle.

## [Grok] 2026-12-07: Cloudflare beacon token for the deferred loader (SCRUM-284)

- Set `<meta name="cf-beacon-token">` in `src/index.html` to the public site token `e494f32efa974187a9c6bd823d1ed2e0`. That meta is defined only there. Prerendered `/` and `/thingamajob` inherit it. The Thingamajob test and sandbox shells do not include it.
- `/js/cloudflare-beacon.js` still reads that meta after `window` load, then idle, and sets `data-cf-beacon` to `{"token":"e494f32efa974187a9c6bd823d1ed2e0"}`. It does not add `spa`. An empty token, or a beacon Cloudflare already injected, still leaves the loader inert.
- The meta is not an inline script, so the CSP placeholder in `public/_headers` is unchanged. A rebuild with the token emptied produced the same 17 inline-script hashes.
- Checked: production build, 538 unit tests, and the three beacon loader tests. Built `/` and `/thingamajob` differ from that empty-token build only in this meta and its comment. `creative-town-hero/index.html` is a separate static page and has no beacon meta.
- James turns off automatic beacon injection in the Cloudflare dashboard. No Lighthouse or PSI from here.

## [Grok] 2026-12-06: first paint is the opening screen (SCRUM-284)

- **Branch:** `cursor/scrum-284-defer-first-paint-chunks-beeb`. Not merged. James runs Lighthouse after deploy. No production Lighthouse/PSI run from here.
- **First paint:** slide 1 (conservatory) stays eager, `fetchpriority="high"`, preloaded. Slides 2..N are `@defer (when slideReady; prefetch on idle)` and are not in the prerender. The next slide and the Shady White Van preload mount after `window` load, then idle, so they are ready before the 9s rotation. Carousel controls, reduced motion, and the keyboard pause stay in the shell.
- **Below the fold** on `/` and `/thingamajob` is `@defer (on viewport; prefetch on idle)` with a fixed-size placeholder: the lower home essay, project gallery, scrum brief, Buildometer teaser, Thingamajob case study, and the footer. The Thingamajob lede and the hiring form stay in the first HTML (the lede is the measured LCP).
- **CSS:** Angular's critical `<style>` stays. The rest of the public sheet is a `media=print` link applied by `/js/public-styles.js` after it downloads (CSP blocks an `onload` handler). Card rules that only the deferred brief and teaser used moved into those components. Dead `.portfolio-cards` rules were removed.
- **Routes:** every non-home route was already `loadComponent` / `loadChildren`. The production trace's `chunk-BGZtwFc_` is not in this build. Initial JS is `main.js` (Angular core, router, header, cookie hunt). The hunt stays in the shell so Rigby can find the cookie. The home route chunk dropped because the gallery left it.
- **Production build, before → after** (raw / estimated transfer):
  - Initial total: 464.86 kB / 122.30 kB → 463.69 kB / 122.15 kB
  - `main.js`: 430.88 kB / 116.09 kB → 430.36 kB / 116.04 kB
  - Largest shared chunk (no entry): 37.69 kB / 5.83 kB → 37.69 kB / 5.86 kB
  - Initial CSS file: 33.99 kB / 6.20 kB → 33.33 kB / 6.11 kB
  - Prerendered `/`: 216,892 bytes (102,494 of style) → 123,258 bytes (44,351 of style)
  - Prerendered `/thingamajob`: 173,324 bytes (76,632 of style) → 113,825 bytes (32,928 of style)
  - Home route chunk: 37.96 kB / 10.16 kB → 27.33 kB / 7.79 kB
- **Checked in Chrome** on the production build, INTERNAL, at 390 / 768 / 1280: overflow 0, one `main`, one `h1`, CLS 0 during load, full stylesheet applied, gallery and case study absent until scrolled into view, footer absent until scrolled, reduced motion disables rotation. No Lighthouse.
- **Beacon (separate commit):** `beacon.min.js` is not in the repo. Cloudflare still auto-injects it. `/js/cloudflare-beacon.js` loads the beacon after `window` load, then idle, and does nothing while `<meta name="cf-beacon-token">` is empty. **James must turn off automatic injection in the Cloudflare dashboard and put the site token in that meta.** The public CSP now allows `static.cloudflareinsights.com` and `cloudflareinsights.com` on both `script-src` and `connect-src`. Same-origin `/cdn-cgi/rum` stays covered by `'self'`.
- **Not done:** a local Lighthouse before/after. Mobile Performance 100 is still James's measurement.

## [Claude] 2026-12-07: scripts and below-fold images load after the hero (#128)

- Why: James's Lighthouse run after #126 still scored desktop 99 on /thingamajob, with FCP 0.66 s and LCP 0.80 s each scoring 0.98. Lighthouse's simulation counts High-priority scripts against FCP, and counts everything fetched before the largest paint against LCP. `main.js` (140 KB) began evaluating 2 ms before first paint, and the cookie sprite and footer glyphs downloaded during the critical window.
- Change (merged 5e673da):
  - `prepare-public-render` adds `fetchpriority="low"` to the `main.js` module script and every modulepreload, including the injected /thingamajob preloads.
  - The new `NearViewport` directive (`src/app/layout/near-viewport/`) gates CSS background and mask images until they are a screen away, with a `@media (scripting: none)` fallback. It is used by `CookieSprite` and the footer social nav.
- Verified locally: production build, render-script tests 3/3, cookie-hunt and footer specs 32/32. On the built /thingamajob page, the sprite and glyphs are not requested at load and do load on scroll. Checked visually at 390, 768 and 1280.
- Next: James reruns desktop and mobile Lighthouse on /thingamajob after deploy. If the score is still short, the remaining option is James's call: turn off Cloudflare Web Analytics auto-injection and load the beacon manually after the page loads. That needs `cloudflareinsights.com` added to the CSP.
- Still parked: SCRUM-288 (the beat-my-score article) waits until 100 is confirmed.

## [Claude] 2026-12-07: icons split out of main (#126)

- **Why:** James reopened desktop Performance on /thingamajob: 99 isn't the bar, 100 is. The point was lost on FCP and LCP (0.98 each). `@lucide/angular` ships as one module, so every icon used anywhere on the site landed in main.js.
- **#126 (SCRUM-284) is merged (3720acb).** A local `svg[appIcon]` component (`src/app/components/icon`) draws Lucide's paths from one small data file per icon, so each icon is bundled only with the chunk that uses it. `@lucide/angular` is uninstalled; its ISC licence is kept in `icon/icons/LICENSE`.
- **Result:** main.js went from 552 KB to 429 KB raw (146 to 116 KB gzipped), and the /thingamajob HTML from 184 to 171 KB. Tests: 537 passed. The icons rendered at 1280, 768 and 390 on the dev server.
- **Next:** after the Workers Builds deploy, James runs desktop Lighthouse on /thingamajob in Incognito. If it's still under 100, the remaining options are the Cloudflare beacon (James's call) and splitting the ~85 KB inline stylesheet.
- **Parked:** SCRUM-288, the "Flex" article daring anyone to beat the score. Start it only after James confirms 100.

## [Claude] 2026-12-07: SCRUM-275 epic closed

- James deployed the shared-briefs Worker (public-shares.sql applied) and confirmed it.
- **Desktop Lighthouse on /thingamajob after #121:** 99 / 100 / 100 / 100. The run had Chrome extensions active. James accepted 99 as close enough, so no further desktop work on this page. SCRUM-284 stays open for mobile Performance only.
- **Jira:** SCRUM-277, 278, 279, 281, 286 and the epic SCRUM-275 moved to Done, since all are live. SCRUM-276, 280 and 282 were already Done. The scores are logged on SCRUM-284, comment 10806.
- **`npm run buildometer:release-check`** (on 53a1adc): status observed, latestEligibleReleaseAt 2026-11-12T15:37:47Z, no newer recorded eligible release. Daily progress is reconciled from Jira Done status by the morning brief (SCRUM-213), so moving these stories to Done is what counts them. No manual scope change was needed.

## [Claude] 2026-12-06 close: shared briefs merged (#123)

- Reviewed and merged Codex's #123 (SCRUM-279 shared briefs, plus SCRUM-281 brief_share and brief_open) as d6bb159. CI passed. Workers Builds deploys the site.
- James's deploy, from the primary checkout: git pull, apply public-shares.sql to D1, npm run build:thingamajob-runtime, then deploy the test Worker. Until the Worker deploys, "Copy link to this brief" shows its error message.
- After that: James tests the live share flow, plus desktop Lighthouse on /thingamajob for #121. Grok holds SCRUM-284 (comment 10804) if desktop Performance is still under 100. Then come the SCRUM-275 epic release checks and the buildometer release check.

## [LD · larry] SCRUM-279 shareable hiring briefs

- The widget mints a share link for the completed evaluation in its session. Shared pages reuse the hiring brief component, support tailored PDF downloads, and keep tokens out of analytics parameters.
- Apply the additive public-shares.sql migration before the Thingamajob Worker deployment. The public site serves the noindex SPA shell, so both the site build and Worker rollout are needed. See server/thingamajob/public-evaluation.md.
- The same PR wires SCRUM-281 brief_share (clipboard or manual) and brief_open (active or expired). James verifies the live share flow and Lighthouse after deployment.

## [LD · larry] SCRUM-278 dated Rillet sample

- The sample is the exact public card from the Dec 6 INTERNAL production rerun of Rillet’s Design Engineer posting on canonical-jd-v11. The on-click module retains the card, title, company, evaluation date and policy. The posting text stays outside the repository.
- The production rerun and five evidence destinations were verified on Worker d080c1fa. Three real why sentences are on SCRUM-277, comment 10792. SCRUM-279 follows after this PR merges.

## [Claude] 2026-12-06 close: poster preload fix (#121)

- **Production desktop Lighthouse on /thingamajob** (James, after #117): 99 / 100 / 100 / 100.
- **#121 (SCRUM-284) is merged (55f861d).**
  - **Problem:** the LCP poster preloads (`data-thingamajob-poster`) rendered at the end of a ~87 KB `<head>`, behind the inline styles.
  - **Fix:** `prepare-public-render.mjs` now moves them right after the viewport meta, as it already does for the homepage LCP preloads.
  - **Next:** James re-tests desktop after the deploy.
- **Testing is James's job.** Agents build to best practice and tell him when to test. Don't spend usage on Lighthouse comparison runs.
- **Waiting on:**
  - Codex: SCRUM-279. After it, Claude wires `brief_share` / `brief_open`.
  - Grok: SCRUM-283, then SCRUM-284. Mobile Performance comes later, per James.
  - Claude: the epic release checks once those land.

## [Claude] 2026-12-06 night: sample brief, SEO and sample events merged

- **Merged to main** (each goes live with the Workers Builds site deploy):
  - **#112 (SCRUM-278, Codex):** the dated Rillet sample brief. I resolved its conflicts with #115, and James approved the merge.
  - **#117 (SCRUM-286):**
    - The /thingamajob h1 now reads "Thingamajob" with "Evidence-backed hiring briefs" under it.
    - A 1200×628 share image from `scripts/generate-share-image.mjs`. `PublicPage.image` drives `og:image` / `twitter:image`, and the card is `summary_large_image` only on pages with an image.
    - `PublicPage.application` makes the page's schema a WebApplication.
    - The meta description is 150 characters.
  - **#119 (SCRUM-281):** opening the sample brief records `thingamajob_sample_open` once per load. Its links carry surface `sample`.
- **SCRUM-281:** only `brief_share` and `brief_open` remain. They get wired with SCRUM-279's shared brief page, using `surface="brief"` on `app-hiring-brief`.
- **Parked:** SCRUM-287, share images for every other public page.
- **Lighthouse:** James's priority is desktop 100. Mobile is being fixed later (SCRUM-284).
- **Still open in SCRUM-275:**
  - Codex: SCRUM-279.
  - Grok: SCRUM-283, then SCRUM-284.
  - Claude: the epic release checks once those land.

## [Claude] 2026-12-06 latest: SCRUM-281 events live, Worker 62505360

- **Live:**
  - PR #115 is merged (8e02815).
  - James deployed the Thingamajob Worker from 8e02815 as **version 62505360**. That supersedes 812cb061 in the entry below.
- **New events (all finite values):**
  - `brief_contact` (surface widget | brief | sample)
  - `brief_share` (method clipboard | manual)
  - `brief_open` (state active | expired)
  - `thingamajob_sample_open`
  - `resume_download` gains an optional `surface` and a `tailored` asset.
  - They are allowlisted in `public-analytics.ts`, `public-event-parameters.ts` and the Worker's `public-evaluation.ts`.
- **Wired now:**
  - The widget's "Email James about this role" link records `brief_contact`/widget.
  - The widget's tailored résumé download records `resume_download`/widget.
- **Still to wire (SCRUM-281 stays open):**
  - **SCRUM-278 (#112):** once it merges, `openSample()` tracks `thingamajob_sample_open`, and the sample brief passes `surface="sample"` to `app-hiring-brief`. `PublicTrack` has a `trackSurface` input for the sample's résumé link.
  - **SCRUM-279:** the shared brief page tracks `brief_open`, uses `surface="brief"`, and its copy-link control tracks `brief_share`.
- **Still open in SCRUM-275:**
  - Codex: the SCRUM-277 receipt, #112 (SCRUM-278), then SCRUM-279.
  - Grok: SCRUM-283 (PSI receipt), then the SCRUM-284 investigation.
  - Claude: the SCRUM-281 sample wiring after #112, then the epic release checks.

## [Claude] 2026-12-06 later: SCRUM-282 live, Worker 812cb061

- **SCRUM-282 is Done.** PR #113 merged (9851d8f). James applied `server/thingamajob/unmet-review.sql` to D1 and deployed the Thingamajob Worker as **version 812cb061**. That supersedes d080c1fa in the entry below.
- The owner-only review is at `https://api-test.djamespoer.com/api/thingamajob/test/app/#/review`. It shows the unmet qualification rows from public evaluations, groups repeated misses, and takes Missing fact / Bad inference labels in `thingamajob_unmet_labels`, which expire with their attempt.
- **New contract (affects anyone touching the harness or analytics):**
  - Stored public results now include `jobTitle` and `company`.
  - INTERNAL-marked browsers send `X-TAMJ-Internal: 1`, and the harness records it as `internal` in the attempt metadata.
  - Any Worker deployed from main now needs the `unmet-review.sql` table (it's already applied to the TEST D1).
- **Still open in SCRUM-275:**
  - Codex: the SCRUM-277 receipt (Rillet rerun), then SCRUM-278 and 279.
  - Grok: SCRUM-283 (PSI receipt), then the SCRUM-284 investigation.
  - Unassigned: the SCRUM-281 events and the epic release checks.

## [Claude] 2026-12-06 late: SCRUM-276/277/280 live, Worker d080c1fa

- **Live:**
  - #107 (SCRUM-277, v11) and #104 (SCRUM-280) are merged; main is 3420b7e.
  - James deployed the Thingamajob Worker from 3420b7e as **version d080c1fa**. SCRUM-276 and SCRUM-277 are both live on the server.
  - /thingamajob shows the new copy and title.
- **Jira:**
  - SCRUM-276, 280 and 285 are Done.
  - SCRUM-277 stays open until Codex posts the INTERNAL Rillet rerun with 3 why sentences.
  - SCRUM-283 is open only for the PSI "Performance 99" item.
- **The "night" entry below said the Worker was not deployed. That is no longer true**; everything else in it stands.
- **Now running:**
  - Codex: Rillet rerun, then SCRUM-278, then 279.
  - Claude: SCRUM-282.
  - Grok: the SCRUM-283 PSI item, then the SCRUM-284 investigation.

## [LD · larry] SCRUM-277 evidence-backed strengths

- The public strength card carries the qualification, a validated one-sentence why, and destination links selected server-side from canonical meets citations. Policy is canonical-jd-v11. Raw truth IDs, statements and citations stay private.
- The client accepts SCRUM-276 cards during the staggered site and Worker rollout. James deploys the Worker after merge. The production Rillet rerun and publication checks follow the rollout.

## [Claude] 2026-12-06 night: what's live, what's next

**Read this before your next baton.** It replaces the "evening" entry where they differ.

- **Merged and live (main site):**
  - #106: SCRUM-283, partly done. "Performance 99" is still on /work/djamespoer because PSI quota was exhausted.
  - #109: SCRUM-285, Done. AGENTS.md now has "Standard of craft"; read it.
  - #103: SCRUM-276 client.
- **Thingamajob Worker is NOT deployed** past 57f21427, so the SCRUM-276 server changes aren't live yet. James will deploy once, from merged main, after #107 merges. That one deploy carries SCRUM-276 and SCRUM-277 (v11).
- **Open PRs, waiting on James:**
  - #107: SCRUM-277. Passed the gate: mobile Performance median 96 vs main 95 locally; desktop 100.
  - #104: SCRUM-280 copy. Merge after #107.
- **Next after the deploy:**
  - Codex: Rillet INTERNAL rerun (3 why sentences, the dated sample), then SCRUM-278, then 279.
  - Claude: SCRUM-282.
  - Grok: the SCRUM-283 PSI item and SCRUM-284.
- **SCRUM-284** (mobile Performance 100): Codex's findings are in comment 10781. Local mobile Performance on main is 95 in Codex's environment and 100 in Claude's; production PSI is the number that counts.
- **The `website` / `resume_download` UTM values** went in with #106.

## [Grok] SCRUM-285 — Standard of craft

- Branch `SCRUM-285-standard-of-craft` from `9241337` (PR #108). Waiting on James. Not merged. #106 / SCRUM-283 was not touched. Baton A (SCRUM-277 onward) was left to Codex.
- AGENTS.md now has "Standard of craft (non-negotiable)" after Product and Objective. No older hero-lazy-load or fetchpriority ban was in the file to reconcile. Route lazy-loading, "a literal is not a token unless it is a design decision," and the unversioned "Target WCAG AA" line were left as they are; the new section names WCAG 2.2 AA as the floor.
- The loading bullet adds the Jira clause the draft shortened: the above-the-fold hero/LCP image stays eager with `fetchpriority="high"`; nothing else gets preload or high priority.
- The public statement is three paragraphs in the djamespoer case study, in "Building the product you're using to evaluate me," after the ownership paragraph. An em dash before "and written..." is the only punctuation change. Both required phrases are exact. Production Performance 99 in that study is unchanged.
- Verified: `ng test --watch=false` 517/517 (existing jsdom canvas warnings). `npm run build` exit 0, 103 prerenders, existing initial-bundle and component-style budget warnings. Prerendered `/work/djamespoer` includes the statement. Dev server, INTERNAL: that page at 390, 768, and 1280 had page overflow 0, one `main`, one `h1`, and axe WCAG 2/2.1/2.2 A/AA violations 0 (`color-contrast` incomplete only). No Lighthouse run; James tests after deploy. Not a production release, so no Buildometer release check. Local build rewrote `build-info.ts`, `journal-routes.ts`, and `sitemap.xml`; those were reverted.

## [Cursor] SCRUM-283 — résumé copy alignment, waiting on James

- Branch `SCRUM-283-site-resume-alignment`. One PR. Not merged. No Jira comment.
- **Performance 99 was not changed.** Keyless PageSpeed Insights returned HTTP 429 (`RESOURCE_EXHAUSTED`, daily Queries quota, consumer project `583797351490`) on every API attempt, and the PSI web UI did not return a score. Local Lighthouse 13.5.0 against production, clean profile, `?internal=1`, also stayed under 100 on mobile. The receipt stays `Post-fix production acceptance: Performance 99; Agentic Browsing 3/3; axe issues 0.`
- EXL work history now names the 2021 Gartner recognition for the platform and keeps James's contribution as the UX, accessibility, and front-end work. It does not say he caused the recognition. Career pause stays off the About page.
- About timeline leads with UX Engineer / Front-End Architect / Product Owner, djamespoer.com, 2026–Present, remote, linked to `/work/djamespoer`.
- `docs/analytics/utm-links.md` now includes `utm_source=website` and `utm_medium=resume_download` (résumé PDF downloaded from the site). The live PDF is not retagged. The SCRUM-281 open question is closed.
- **Verified:** `npm test` 516/516. `npm run build` exit 0; existing initial-bundle and component-style budget warnings remain. Generated `build-info.ts`, `journal-routes.ts`, and `sitemap.xml` churn was restored and not committed. Local preview of `/about` and `/work/exl` at 390, 768, and 1280: no horizontal overflow, `portfolio.analytics.internal=1`, no GA or GTM requests. Desktop Lighthouse on that preview: 100/100/100/100. Mobile preview Performance was 94 (`/about`, three runs) and 93, 93, 92 (`/work/exl`). Not a production release, so no Buildometer release check.
- **Not verified:** a PageSpeed Insights score. The protected Library of Truth store is not in this checkout.




## [Claude] 2026-12-06 evening: Thingamajob 1.0 state, new standards, gate changes

**Read this before you start any SCRUM-275 baton.**

- **Live:** SCRUM-274 is Done. `PUBLIC_EVALUATIONS` → `thingamajob-public-test` is bound on Worker version 57f21427, with a 90-day lifecycle rule. PR #102 (handoff) and #105 (UTM docs) are merged.
- **Merged but not deployed:** SCRUM-276 (#103, `162327b`). James still has to deploy the Thingamajob Worker from the primary checkout on merged main.
- **Open PRs:**
  - #104 SCRUM-280 copy (Claude). Waiting on James. Includes the `public-pages.ts` prerendered title fix. Local Lighthouse 100 in all four categories on mobile and desktop, same as main.
  - #107 SCRUM-277 (Codex). Draft, `canonical-jd-v11`. Desktop 100; mobile 95 in Codex's environment, not yet compared with main.
  - #106 SCRUM-283 (Grok). Site copy aligned with the résumés.
- **Lighthouse gate (James, 2026-12-06), see the SCRUM-276 comment:**
  - Desktop 100 in all four categories.
  - Mobile 100 in Accessibility, Best Practices and SEO.
  - Mobile Performance no lower than main in the same environment.
  - Mobile Performance 100 has never been reached; it is the open goal in **SCRUM-284**.
- **Decisions:**
  - The SCRUM-278 sample uses the **Rillet** posting (SCRUM-278 comment 10785).
  - The career pause stays off the public About page (SCRUM-283).
- **New standard (James): the site is a master class** in UX/UI, HTML, Sass, front-end engineering, WCAG 2.2 AA and design systems. Code is human-readable and optimized for performance, both at once. **No automatic or scheduled checks**; James tests after each deploy. SCRUM-285 writes this into AGENTS.md, with corrections: the LCP image stays eager with `fetchpriority="high"`, and literal values are fine when they aren't design decisions.
- **Order of work:** #107 → James deploys v11 → Codex runs the Rillet INTERNAL rerun (3 why sentences plus the dated sample) → SCRUM-278 → 279 → 281 events/release. SCRUM-282 (owner review) starts after 277 merges.

## [LD · larry] SCRUM-276 hiring brief

- The widget renders its result through `app-hiring-brief`. The public card and pitch expose strengths and their count. Unmet rows remain in the private retained result.
- The sample text is reserved for SCRUM-278 to wire up. Evidence and why sentences follow in SCRUM-277 after this branch merges.
- James deploys the Thingamajob Worker from the primary checkout after merge. The client and Worker both need to be live for the public contract change to take effect.

## [Cursor] SCRUM-281 — tagged-link convention documented

- Added `docs/analytics/utm-links.md` only. No application code and no PDF changes. Branch `SCRUM-281-utm-links`, waiting on James to merge.
- Convention read from SCRUM-281 on djamespoer.atlassian.net: `utm_campaign=job-search`; sources `applyall | linkedin | resume-direct | email-signature`; mediums `resume | profile | post | email`.
- 2026-12-06 PDF URI dump: the ApplyAll résumé (md5 `a4361d51534f8b412d2034f00280481b`) uses `applyall` / `resume`. The site file `public/assets/resume/d-james-poer-resume.pdf` (PR #101, md5 `fee3f807aed68affc014f5bb7c89a505`) uses `website` / `resume_download`, which are outside the convention. The long-form PDF is untagged.
- Open for James: add `website` and `resume_download` to the convention, or retag the site PDF. No Jira comment posted from this pass.
- All 34 `djamespoer.com` links in the doc returned HTTP 200 with no redirect. Spot-checked `/thingamajob` and received the portfolio HTML.

## [Claude] 2026-12-06: security fixes live, Library of Truth +14, Thingamajob 1.0 planned

- **Security mediums are live and Done** (PR #98, `v2026.12.06-4`):
  - SCRUM-271: per-visitor-IP `JD_CLIENT_LIMIT`, checked before any harness write.
  - SCRUM-272: `workers_dev: false`; sign-in links are pinned to djamespoer.com.
  - SCRUM-273: display names that impersonate the owner are rejected; renamed comments go back to pending; the owner gets an "Author" badge.
- **Harness 404 fixed** (PR #99). The Worker's TEST_UI assets now point at `dist/thingamajob-runtime/browser`, which includes `sandbox/`. Always run `npm run build:thingamajob-runtime` before deploying the Worker.
- **SCRUM-274 is merged but not live** (PR #100). Public harness content moves to the new `PUBLIC_EVALUATIONS` binding (bucket `thingamajob-public-test`). The canonical private config already has the binding. Before it goes live, James must:
  1. create the bucket;
  2. add the 90-day lifecycle rule on `thingamajob-originals-test` for `public-evaluations/`;
  3. redeploy the Worker.
  
  Commands are on SCRUM-274.
- **Library of Truth: 288 → 302.** On 2026-12-06 James confirmed in chat the 14 facts added in run `owner-resume-facts-20261206` (SCRUM-174 owner-source pattern; prior rows unchanged). Details are on SCRUM-163.
- **Lighthouse 100 is the standard.** Every category, on code shipped under James's name. Only environmental noise excuses less, and a shortfall is fixed immediately.
- **Jira cleanup:** SCRUM-206, 239 and 265–268 closed as Done; they were already live.
- **Next: epic SCRUM-275, Thingamajob 1.0 hiring brief** (7 stories, 29 points). The public brief shows only evidence-backed strengths (what, why, where). Ramp-up lists and "X of Y" are being removed, and unmet requirements go to James privately (SCRUM-282). The execution plan and batons are in the SCRUM-275 comments:
  - Codex: 276 → 277 → 278 → 279 → 281 events and release.
  - Claude: 280 copy.
  - Grok: 281 docs.
  - Claude or Grok: 282.
  - Blocked on James: the sample posting (278) and the SCRUM-274 rollout (279).
- **Not verified:** no fresh Lighthouse run today, because the PageSpeed API daily quota was exhausted.

## [Cursor] Short-form and long-form résumés updated

- Replaced `public/assets/resume/d-james-poer-resume.pdf` with the approved 3-page US Letter file. Path unchanged. md5 `fee3f807aed68affc014f5bb7c89a505`.
- Replaced `public/assets/resume/d-james-poer-comprehensive.pdf` so the long form includes the approved short-form facts and keeps the older long-form detail that does not conflict. Natural pagination is 5 US Letter pages. Filename unchanged. Links inside it are absolute site URLs with no campaign tags.
- `/resume` page counts are now 3 pages (short) and 5 pages (long). No style or layout change.
- No precache hash, cache-busting query, service worker, or sitemap entry referenced the PDF bytes. Dated SCRUM-174 receipts still describe the November files and were left as history.
- Case studies, work-history essays, the About timeline, and homepage slides were not edited. The djamespoer case study still records production Performance 99, while the approved résumé says Lighthouse 100. EXL work history still uses the softer Gartner sentence and names Angular 7 / Angular 10; those version numbers are not in the approved short form, so they were not copied into the long-form PDF.
- `npm run build` passed (exit 0). Existing initial-bundle and component-style budget warnings remain. Built copies of both PDFs match the public files. Prerendered `/resume` says 3 pages and 5 pages and links to the same paths. Local mobile Lighthouse on the static preview: Performance 68, Accessibility 100, Best Practices 100, SEO 100. The performance misses are the local server (no compression or cache, unused JavaScript), not the résumé text. No horizontal overflow at 390, 768, or 1280. Not a production release, so no Buildometer release check. Production Lighthouse was not re-run.

## [Claude] SCRUM-258 follow-up — legacy /.well-known/ai-catalog.json restored

- Chrome 158 DevTools bundles Lighthouse 13.5, which only probes `/.well-known/ai-catalog.json`. Removing it made `ard-schema` "Not applicable", so Agentic Browsing dropped from 4/4 to 3/3.
- The same manifest is now served at both paths. Lighthouse 13.6+ reads `ard.json` first, so it gets full credit, and 13.5 counts the check again.

## [Claude] SCRUM-253 — Blog comments, approved before they appear

- **Schema:** `server/auth/migrations/0002_comments.sql` adds a `comments` table to D1 `djamespoer-accounts`.
  - It must be applied remotely before this deploys: `npx wrangler d1 migrations apply djamespoer-accounts --remote`.
  - Account deletion now deletes comments too, and needs the table.
- **Worker:** `server/comments/comments.ts` serves `/api/comments/*` (in `run_worker_first`).
  - Reading: anyone sees approved comments, authors also see their own pending ones, and the owner sees all.
  - Posting needs a signed-in account (`authorize`). Plain text, 2,000 characters max. Limits: 3 per 10 minutes and 20 a day per account; the owner is exempt.
  - Approving is owner only. Deleting is the author or the owner.
  - The owner's own comments are approved on post.
  - New pending comments email `djamespoer@djamespoer.com` through Brevo (tag `comment-waiting`), using `waitUntil`.
- **Client:**
  - `app-article-comments` sits in each article under the share row, inside `@defer (on viewport)`. The placeholder reserves the same height (8.5rem) and keeps the `#comments` anchor. Measured locally: no layout shift on swap.
  - `/account` shows the owner "Comments waiting" with links to each thread.
  - The Privacy Policy and Terms (`#comments`) describe comments.
- **Owner role:** granting it is still manual (see SCRUM-252 below). James's account needs `role='owner'` before he can approve.
- **Deferred:** Turnstile is parked as SCRUM-263, because it needs a widget in James's Cloudflare account plus CSP changes.
- **Verified:**
  - `node --test server/comments/comments.test.mjs` 9/9 and `server/auth/auth.test.mjs` 13/13; CI now runs both. `tsc` is clean for `server/comments`.
  - Article spec 15/15. Two specs now call `compileComponents()`, because the deferred block has external resources.
  - `npm run build` passes. Its initial-budget warning predates this change; comments ship in a lazy chunk.
  - Local `wrangler dev` with seeded users, signed-out view, then reader, then owner: empty-post error and focus, post shows as pending, HTML and URLs stay text, focus moves to the new comment, owner approves, public JSON shows it.

## [Claude] SCRUM-260 — Article share row on site specs

- Rebuilt on the site's specs:
  - Shared button chrome: `a.button-link` for the networks, a native `button` for sharing.
  - One share action: "Share…" where a share sheet exists, "Copy link" elsewhere, both with Lucide icons.
  - Network icons at `.action-icon` size; no underline on hover or focus.
- Verified on `ng serve` at 1280×800.

## [Claude] SCRUM-259 — Checkout returns open the Coffee drawer; no noindex pages

- Stripe now returns to `/?coffee=thanks&session_id=…` or `/?coffee=cancelled`. `CoffeeDrawerService.resumeCheckout()` reads and strips those parameters, then opens the drawer on `CoffeeReturn`.
- The old `/coffee/*` URLs 302 to the new ones for checkouts already in flight; their routes and prerender entries are gone.
- Why: the separate noindex pages pinned Lighthouse SEO at 66 (`is-crawlable`). That was a design miss in SCRUM-246.
- Verified locally: `wrangler dev` (redirects, drawer states, clean URL) and `ng serve` stand-in (paid, pending→paid, cancelled, focus). Coffee and tip server tests pass. The production Lighthouse run comes after deploy.

## [Claude] SCRUM-258 — ARD manifest moved to /.well-known/ard.json

- Lighthouse 13.7 gave Agentic Browsing partial credit (`ard-schema` 0.9) because the manifest sat only at the legacy `/.well-known/ai-catalog.json`.
- Moved the file to `ard.json`; the content is unchanged.
- Measured on Lighthouse 13.7 for `/coffee/thanks` after SCRUM-256/257: Performance 97, CLS 0, Accessibility 100, Best Practices 100. SEO 66 is `is-crawlable`, pending James's call on noindex.

## [Claude] SCRUM-257 — Coffee drawer: one scrollbar, not three

- The drawer content is now the only scroller: the `<dialog>` gets `overflow: hidden`, and the content gets `overscroll-behavior: contain`.
- Global `html:has(dialog:modal) { overflow: hidden; }` locks the page while any modal is open.
- Checked by injecting the CSS on the live site at 1400×900: one scroller while open, and the page scrolls after close. The full build was left to Workers Builds.

## [Claude] SCRUM-256 — Coffee return pages no longer shift the footer

- Lighthouse on `/coffee/thanks` measured CLS 0.112 (Performance 95). Cause: the Worker served the CSR shell for `/coffee/thanks` and `/coffee/cancelled`, so the footer painted and was then pushed down by the lazy page.
- Fix:
  - Both routes are prerendered (`src/main.server.ts`) but stay unlisted, with no sitemap entry and noindex kept.
  - `tipReturnPage` serves the prerendered page and falls back to the shell.
  - `CoffeeReturn.view` is a `linkedSignal` from `kind`.
- Verified locally with `wrangler dev` at 375×812: CLS 0 on both pages, `session_id` stripped from the URL, X-Robots-Tag, no-referrer, no-store and CSP headers intact. Unit tests were left to CI.
- SEO 66 on these pages is the intentional `noindex` (`is-crawlable`), not a defect.

## [Claude] SCRUM-252 — passwordless sign-in built (PR open, not merged)

**2026-12-05, built to the approved SCRUM-251 design.** Branch `SCRUM-252-passwordless-login`. Merging and the production check are James's.

- **Worker** `server/auth/auth.ts`, routed from `server/buildometer/worker.ts` (`/api/auth/*` in `run_worker_first`). Passkeys use `@simplewebauthn/server` with discoverable credentials, and `rpID` is `djamespoer.com` (local hosts use their own hostname). The emailed link lasts 15 minutes and works once; the conditional `UPDATE … WHERE used_at IS NULL` is the guarantee. Sessions use `__Host-djp_session` (30 days, renewed at most once a day). Every write is a same-origin JSON POST. `authorize(request, env, 'owner')` is the server-side role check that SCRUM-253 should use.
- **D1** `djamespoer-accounts` (b7fe2e60-d45f-4754-80ca-5f3ed47593b9), binding `ACCOUNTS`, schema in `server/auth/migrations/0001_accounts.sql`, already applied remotely. There's one table beyond the design, `auth_challenges`: single-use WebAuthn challenges kept server-side so assertions can't be replayed.
- **Limits:** `AUTH_LIMITER` (namespace 1049, 10/min per IP per route). A per-address cap of 3 live links is read from D1 rather than KV; once it's hit, the reply stays the same and no email is sent.
- **Email:** Brevo `/v3/smtp/email`, sender `djamespoer.com <login@djamespoer.com>`, reply-to `djamespoer@djamespoer.com`. **Brevo documents no per-message switch to turn click tracking off.** So the email is plain text only (no HTML anchors to rewrite) and the token sits in the URL fragment; the link page strips it immediately and POSTs it only on **Sign in**. Whether Brevo still wraps plain-text links is unverified until a real email arrives.
- **Angular:** lazy `/sign-in`, `/sign-in/link` and `/account` (`src/app/features/auth`), served by the Worker's CSR shell with noindex (`CLIENT_SHELL_PATHS`). `@simplewebauthn/browser` loads only in the auth chunks. GA `sign_in`/`sign_up` carry `method` only. The Privacy page has an "Accounts" section.
- **Owner role:** no code grants it. After James signs up, set it with `npx wrangler d1 execute djamespoer-accounts --remote --command "UPDATE users SET role='owner' WHERE email='<his address>'"`.
- **Verified:** `node --test server/auth/auth.test.mjs` 13/13 (the real schema on node:sqlite); CI now runs it. `ng test` 510/510. `npm run build` passes and the CSP hash step ran. Its "initial bundle over budget" warning (517 kB) involves no auth code, which ships only in lazy chunks. `tsc` is clean for `server/auth` and `server/buildometer`. Under local `wrangler dev`, with the token seeded into the local D1: link → Sign in → account, display name saved, delete confirmation (focus moves to its heading) → signed out, and a dead link explains itself. axe shows 0 violations on `/sign-in` and `/account`, and there were no CSP console errors.
- **Not verified:** a real Brevo send, any passkey ceremony (the browser pane has no authenticator), mobile and screen-reader passes. All of these belong to James's production check.

## [Claude] SCRUM-205 and SCRUM-250 — public zips removed; article share row

**2026-12-05, at James's direction ("205 and 250, go on to the next").**

- **SCRUM-205 (PR 77):** `git rm` of `public/djamespoer-hero-assets-recovered.zip` (12 MB) and `public/djamespoer-favicons(1).zip`. Nothing referenced them, and git history keeps them. After deploy, both URLs should return 404.
- **SCRUM-250 (PR 78):** `app-article-share` (`src/app/components/article-share`) sits under each article's signature.
  - Plain share links for LinkedIn, Bluesky, X and Facebook, with Copy link (`role=status`).
  - The native share sheet shows only where `navigator.share` exists. It's checked after hydration.
  - No scripts, SDKs or cookies. GA `article_share` sends `network` only, and it's in the allowlist.
  - Checked: article and analytics specs passed 56/56. On the dev server, the URLs encode the article URL and title, every control is 44px, and Copy link announced "Link copied."
  - Not checked: the real share sheet on a phone, and each network's compose page.
- **Jira cleanup (same day):** about 35 stale tickets closed with comments. New stories: SCRUM-250 to 253. SCRUM-110 (the logo hit area) was verified fixed on production and closed with no code change. Group D projects (Erica, Creative Town, Thingamajob Phase 1, SWV, Pig Lips, sprites 37/38) are kept open.
- **SCRUM-202 (PRs 79 and 80):** a `/*` rule in `public/_headers` adds HSTS (1 year, no preload), nosniff, strict-origin-when-cross-origin, X-Frame-Options SAMEORIGIN, and a Permissions-Policy denying camera, microphone, geolocation and payment.
  - It also adds a **report-only** CSP that matches today's site, with `'unsafe-inline'` for scripts and styles, GA/GTM, the Cloudflare beacon, and the SWV and YouTube frames.
  - Production checked: `curl -sI` shows every header. Creative Town (same-origin frame plus YouTube) renders. The only report was the Cloudflare beacon, which PR 80 allows.
  - Follow-up: replace `'unsafe-inline'` with hashes and enforce the CSP. Also add the headers to Worker-first routes (`/api/*`, `/coffee/thanks`, `/coffee/cancelled`).
- **SCRUM-251 approved** (James: "Approve as recommended"): use Brevo for email (James creates the API key as a Worker secret when needed), sign-in only where needed, rate limits with no Turnstile, display names only. Done.
- **SCRUM-254:** the CSP is **enforced**. `scripts/csp-hashes.mjs` (last postbuild step) hashes every executable inline script in the built pages into the built `_headers`, replacing `'inline-script-hashes'`. The build fails if that's impossible. Styles keep `'unsafe-inline'` (Angular style bindings).
  - Worker-first responses get the same baseline headers through `withSecurityHeaders` in `server/buildometer/worker.ts`. API routes also get `default-src 'none'` and DENY framing.
  - Tested locally with `wrangler dev` on the built site: no CSP errors on home, an article, Creative Town, Thingamajob or `/coffee/cancelled`.
  - **If a page breaks after a deploy, check the console for CSP errors first.** A new inline script is picked up automatically on the next build.
- **Next:** SCRUM-252 login build (it needs James's Brevo API key), then SCRUM-253 comments. Previously the plan was SCRUM-251 login design (passkeys plus an emailed sign-in link). James must approve the design in the story before any build. Then SCRUM-252 build, then SCRUM-253 comments.

## [Claude] SCRUM-130 — "Buy James a coffee" tip live (SCRUM-244 to 248 Done)

**Live (2026-12-04), at James's direction.** PR 72 (be902c5) merged; Workers Builds, test and tag succeeded. PR 74 (cc5c5f2): the live-key host guard also matches restricted `rk_live_` keys. PR 73: `/private/` is git-ignored (James's local credentials live there). Live Stripe uses a restricted key with only Checkout Sessions: Write (a live session was created with it), a webhook destination `https://djamespoer.com/api/tip/webhook` on `checkout.session.completed`, and Worker secrets `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `TIP_EMAIL_TO`. Unsigned webhook returns 400. Support email in Stripe is djamespoer@djamespoer.com, matching `TIP_COPY.support`. Release check: James made a real $3 tip on production and refunded it; he reported it working (refund email still pending when reported). `buildometer:release-check`: observed, no newer recorded eligible release, nothing appended. Not done: axe/screen-reader pass (James stopped it to test on production). Open: SCRUM-249 copy pass (all wording is placeholder) and SCRUM-202 security review.

Branch `SCRUM-130-coffee-tip`, one PR for James's review. Built to SCRUM-158 and its canvas. All copy is SCRUM-249 placeholder in `src/app/features/coffee/tip-copy.ts` (server-side Stripe line-item and email strings: `TIP_COPY` in `server/tip/tip.ts`).

- **SCRUM-244 Worker** (`server/tip/tip.ts`, routed from `server/buildometer/worker.ts`): `POST /api/tip/session` (same-origin, $3–$500 whole dollars, note ≤ 280 with control characters stripped, idempotency key, `TIP_LIMITER` 5/min/IP), `GET /api/tip/session/:id` (paid | pending | failed | expired, from Stripe, coffee-tip sessions only), `POST /api/tip/webhook` (v1 signature on the raw body, 5-minute tolerance, each event ID once in KV `TIP_EVENTS` for 7 days). Live keys are refused off djamespoer.com. Minimal REST client, no Stripe SDK. `/coffee/thanks` and `/coffee/cancelled` get the CSR shell with a 200, noindex and `Referrer-Policy: no-referrer`. KV namespace `djamespoer-tip-events` (94fe51c7370d43d39ab37ef97912f92d) was created for this.
- **Descriptor deviation:** Stripe rejects a per-session `statement_descriptor` on card charges (wallets included), so DJAMESPOER.COM must be the Stripe account's statement descriptor (dashboard setting). No descriptor parameter is sent.
- **SCRUM-245** `app-coffee-tip` under the PageSpeed challenge in the drawer. **SCRUM-246** lazy return pages (`features/coffee/return`); Rigby shows only on verified paid, hidden when explicitly turned off (new `RigbyPreferences.declined`), still when paused or with reduced motion, and dropped in forced colors. **SCRUM-248** Terms `#tips` and Privacy "Coffee tips and payments". **SCRUM-247** email via the `send_email` binding `TIP_EMAIL` (structured `send()`), recipient from the `TIP_EMAIL_TO` secret, sender `tips@djamespoer.com`.

**UI without Stripe (James, 2026-12-03: "stripe is a tomorrow problem, build out the containers!"):** the drawer and return pages go through the typed `TipApi` (`src/app/features/coffee/tip-api.ts`). Production uses `WorkerTipApi`; the dev server (`isDevMode()`) uses `TipStandIn`, with no network and no Stripe. Pick a state with `?tip-demo=paid|pending|slow|failed|expired|rate_limited|unavailable` on any page before checkout, or open `/coffee/thanks?session_id=cs_test_demo<state>000` directly (`ratelimited` without the underscore). `/coffee/cancelled` needs no session. Dev server, INTERNAL: paid rendered with Rigby and his star, and `session_id` was removed from the URL. The drawer showed the tip section. Checkout with `pending` went from "Still confirming…" to "Thanks for the coffee!", with focus on the H1. Coffee specs (tip-api, coffee-tip, coffee-return) passed 15/15.

Verified: `node --test server/tip/tip.test.mjs` 11/11 (fake Stripe client, locally generated whsec); `tsc -p server/buildometer/tsconfig.json` clean; focused Vitest: coffee-tip 5/5, coffee-return 7/7, public-event-parameters, app.routes, cookie-preferences and rigby-greeting passed (32 tests across 4 files). Not run: full suite, production build (CI and Workers Builds do those), browser or visual check, axe, any Stripe call.

**Stripe (2026-12-04).** James created and activated the Stripe account (sole proprietor, category Blogs and written content, descriptor DJAMESPOER.COM, Radar Lite, Stripe Tax off, passkey 2FA, payment methods Cards/Apple Pay/Google Pay/Link only, branding = rum-runner #211827/#e5bacf with the wordmark PNG, receipts on). Bank linked; payout destination set to the bank (takes 1–2 days). Local end-to-end in the sandbox passed: production build under `wrangler dev`, `stripe listen` forwarding `checkout.session.completed`, James paid with test card 4242 → session 200, webhook verified 200 (`tip_notified`), `send_email` called (local simulation), thanks page paid with Rigby. Local secrets live only in the worktree's git-ignored `.dev.vars`. Stripe CLI installed via winget (not on PATH in already-open terminals). Open decision: one support email for Stripe public details and `TIP_COPY.support` (Stripe has James's Gmail; the pages say djamespoer@djamespoer.com). Still to do before release: SCRUM-249 copy pass, accessibility pass, SCRUM-202 security review; then at release, in order: Email Routing on with the destination verified, Worker secrets `STRIPE_SECRET_KEY` (live, ideally a restricted key with Checkout Sessions write/read), `TIP_EMAIL_TO`, merge + deploy, then the live webhook endpoint `https://djamespoer.com/api/tip/webhook` (`checkout.session.completed`) and its `STRIPE_WEBHOOK_SECRET`, then one live tip refunded as the release check. Don't create the live webhook before the route is deployed: failed deliveries make Stripe disable the endpoint.

## [Claude] SCRUM-242 — Rigby dances on phones; coffee tip designed (SCRUM-158)

**SCRUM-242 (live, Jira Done).** PR 70 (merge 38e7ae1). Before a dance starts, `placeCompanion` looks for a blank ~179px square on screen. A text-dense phone screen has none, so `playDance` cancelled the dance and Rigby stayed hidden until the next scroll. The dance now falls back to a centered, lower start spot. Owner rule, confirmed by James: Rigby may move over content but must never hold still and obscure it. The old spec that skipped the dance was rewritten. Verified: reproduced on production at 375x812; on a branch dev server the dance played and scroll ended it. `rigby-guide.spec.ts` 6/6 passed locally; CI test passed; Workers Builds succeeded on 38e7ae1. Not checked: a real phone, and desktop after the change. `buildometer:release-check`: observed 2026-12-03T15:01:26Z, no newer recorded eligible release, nothing appended. Points come from the daily Jira reconciliation.

**Payments direction (design only, nothing built).** James chose "Buy James a coffee": a Stripe Checkout tip inside the Coffee drawer, with a note, both notification types, a researched refund policy and Rigby's Teddy Bear School thank-you. The full design is in SCRUM-158 and awaits James's approval. SCRUM-130 waits on that approval. Accounts (SCRUM-129) have no purpose yet. James's rule: no build before he approves the design.

## [Claude] SCRUM-233 — Coffee scans back on PageSpeed, manual fallback on every failure

Every live coffee scan was failing with `runner_unavailable`. SCRUM-215's Cloudflare Browser Run sandbox can't finish a Lighthouse performance audit of real pages (djamespoer.com and apple.com return 422; example.com passes). PR 61 goes back to PageSpeed Insights (`PAGESPEED_API_KEY`). Both sites run in parallel with one fast retry, and a verdict requires a matching Lighthouse/Chrome major/settings. It removes the Browser Run binding and the vendored Lighthouse bundle. The existing manual Lighthouse steps now show on every failed scan and every partial or no-verdict result. Try again stays, except for `browser_quota`.

Validation:
- `node --test server/coffee/coffee.test.mjs` passes 7/7.
- Dev server: a failed scan shows the error, Try again and the manual steps.
- Preview version 848be3ab, all with the real key:
  - mobile solo: 200 in 16 s
  - mozilla.org desktop challenge: verified verdict in 15 s
  - tomjohn.design and github.com: Google timed out at about 120 s; returned djamespoer.com plus `timeout`
  - wikipedia.org: `psi_down`
- djamespoer.com's own run succeeded in all 5 live scans.

Not merged.

## [Grok] SCRUM-222 — early Rigby cookie

The factory slide destination had claimed `/blognostisphere/the-tyranny-of-good-enough`, so SCRUM-190 never added `article-the-tyranny-of-good-enough`. The only stop was `slide-the-tyranny-of-good-enough`, rendered by the shared inline cookie after the signature. Article paths now keep their own stop (`slide-big-dumb-bass` stays). This essay’s placement is `early`: the same `app-hidden-cookie` and cookie sprite sit under the byline, before the body. Other article cookies stay after the signature. Existing flavors were left in place. Not merged.

## [Grok] Rigby cookie blues

SCRUM-227 (PR 54, not merged): one cookie-blues celebration built only from Rigby's painted sprites. `cookie-blues-v2.webp` (62 KB, `scripts/rigby/build-cookie-blues.mjs`) recolors his fur blue and bakes wayfarers on his eyes. He eats, swells 1.4x blue, then breakdances between five viewport spots on a loop until the visitor scrolls, then deflates to orange. Escape, route change and manual tricks end it at once. Reduced motion is a blue still. Cookie-hunt specs pass; no Lighthouse run.

## [Grok] SCRUM-222 — The Tyranny of Good Enough

Article copy is Classic’s SCRUM-222 comment 10617 (public author Blognosticator). No article branch or PR had set a slug. Slug is `the-tyranny-of-good-enough`. Page follows the existing magazine article (hero, dek, pull quotes, sources). It is first on the Blognostisphere index. The supplied factory hero is a registered slide at `/blognostisphere/the-tyranny-of-good-enough` and is in the home carousel. Poster and plates are lazy: no preload, no fetchpriority. Motion CSS and plates wait for load, idle, and in-view; reduced motion stays on the poster. Pause control is the keyboard-only `slide-motion-control`.

Validation: `npm test` 485/485. Production build passed, 95 prerenders, existing initial/footer/Rigby/dashboard budget warnings only. Prerendered article has one H1, lazy poster, no preload, motion plates without `src`. Chrome on the built site: desktop hero is 1280×427 (3:1) with the title in the dark field; 412px stacks the title under a 2.13:1 crop; reduced motion did not request motion plates. No Lighthouse run. Not merged.

## [Grok] SCRUM-135 — Thingamajob Best Practices image resolution

Live `/thingamajob` Best Practices was 96. The failing audit is `image-size-responsive` at DPR 2: plates whose displayed box is 64px or smaller need a full 2× bitmap, and the 2172 exports are only about 1.7×. Larger plates already pass the 0.75 large-image allowance. Re-exported the small plates (and fan-a, which lands on the 64px line) from the masters at 2.5× their max desktop CSS size, AVIF plus WebP, and pointed srcset/sizes at that candidate. Poster, layout, and deferred loading are unchanged. Not merged.

## [Grok] SCRUM-135 — Thingamajob v2 layered slide

James approved the v2 layered machine. Branch `cursor/thingamajob-v2-layered-slide-8d91`. `/thingamajob` and the home carousel both use `app-thingamajob-slide`. Home no longer drops `thingamajob` from the deck; IPS, Buildometer, and EXL stay out.

Poster is the hero LCP: responsive AVIF preload, eager, `fetchpriority=high`, 2172×724. Motion plates and `motion.css` stay unloaded until window load, idle, and in view. Reduced motion loads the poster only. CSS transform/opacity only. Desktop stays 3:1 with the title over the dark field. Mobile uses the package's 2:1 crop (700px) with the title in normal flow below the image. Pause control and real HTML title/subtitle remain. V1 assets were left in place. Masters are in `artwork/thingamajob-v2/masters` and are not deployed.

Validation: production `ng build` prerendered the hero with the preload and eager poster and no motion `src` (existing initial/footer/Rigby budget warnings only; no new component-style warning). The first prerender hit Domino's missing `ParentNode.append`; preload links now use `appendChild`. Focused slide tests 4/4, Thingamajob page test, and app shell tests passed. Chrome on the built site: desktop 3:1 one-line title, mobile 2:1 title below, reduced motion fetched only the poster, carousel slide restored with a lazy poster and no hero preload. No Lighthouse run. Not deployed, not tagged, not marked Done.

Next: James reviews, merges, and runs Lighthouse on `/thingamajob` plus a visual pass of the hero and the restored carousel slide.

## Footer policy links and terms page — November 29

Added /terms-of-service and styled both footer policy links with shared button tokens while retaining native link behavior. Terms cover use of the portfolio and Thingamajob.

## [Larry] SCRUM-209 - Thingamajob hero correction

Removed old1086px destination cap: existing machinery hero now fills the standard page shell and uses shared page-hero top/bottom spacing, retaining3:1 aspect. Removed mistakenly added second text-hero styling. Case-study cards now use shared responsive two-column/single-column grid and existing four theme color turns repeated over nine cards. Copy, hero art and evaluator behavior unchanged. Production build passed; INTERNAL/intercepted Chrome1440/390/320 confirmed hero width equals page width,4 colors,2/1 columns, no overflow, evaluator mounted, one H1 and scoped axe0. Desktop screenshot inspected. Owner visual acceptance pending.

## [Larry] SCRUM-209 - Thingamajob shared styling

Owner requested current About/Resume styling on /thingamajob. Reuses showcase hero/headline/lead and section cards, adds inline-size container and existing tall-sky policy. Illustrated hero, all copy, evaluator, analytics and controls preserved; no behavioral/backend changes. Production build passed with existing warnings. INTERNAL/intercepted Chrome at1440/390/320: one H1, nine case-study cards, textarea mounted, no overflow; scoped axe0. Mobile screenshot inspected. Normal pipeline release follows; owner visual acceptance remains pending.

## [Larry] SCRUM-209 — Resume visual parity correction

Shared About's existing headline, accent and lead spacing roles with Resume, including its opening paragraph scale. About computed typography preserved; copy, downloads, tracking and cookie unchanged. Production build passed with existing warnings. INTERNAL/intercepted Chrome checks at 1440/390/320 passed exact role parity, one H1, three cards, no overflow and scoped axe zero. No benchmark scans. James retains visual acceptance.

## [Larry] SCRUM-209 - About/Resume sky, shared Resume styling, About Coffee action

Owner requested the established tall sky on About pages, current site styling on /resume and Coffee? in the About dropdown. app.scss now includes app-about/app-resume in the existing extended-header-sky policy; no sky renderer/carousel/animation change. Resume reuses approved showcase hero/three-tile vocabulary and container queries, with full-card links/focus inherited from the shared system. Exact existing prose/order, downloads, /thingamajob, publicTrack and hidden cookie preserved; original PDF bytes unchanged. About content untouched.

About dropdown adds the existing Coffee drawer action, retaining the standalone Coffee? button. The new handler collapses the menu and saves a visible desktop About/mobile Menu trigger for dialog focus restoration; no new Coffee route or analytics event. Scope is presentation/navigation only, not the parked benchmark investigation.

Validation:18 focused Header/About tests pass (existing jsdom canvas warnings); production build84 prerenders passes with existing soft budget/module warnings. Built Chrome checks pass About/Resume at1440/390/320: one main/H1, extended scene below header,3/1 tile columns, no overflow; scoped Resume axe0 violations; Coffee pointer/keyboard/escape/focus return on desktop/mobile; exact normalized prose and original PDF bytes verified. Screenshots inspected. An early mobile fixture tried focusing before the submenu was visible; waiting for actual visibility resolves the fixture, no assertions relaxed. INTERNAL before scripts, all external collectors intercepted, zero browser-service scans. Evidence ignored tmp/page-style-receipt.json, focused-tests.log and screenshots. Next: normal PR/main release and production verification; James retains visual acceptance.

## [Larry] SCRUM-215 ? manual fallback for exhausted automation allowance

Quota errors now show a native-HTML manual Lighthouse guide in the existing Coffee drawer, with validated links to the entered site and DJP. Instructions cover desktop Chrome/Incognito, same window/DevTools layout, loaded page and full state URL, Navigation + selected device, the same four categories/storage/throttling, JSON export and sequential runs. Loading/error previews do not count as completed tests. Automated submit/solo/retry controls are suppressed for the exhausted state, including Enter; reload after the midnight-UTC allowance reset. Existing styles/focus/consent/INTERNAL behavior reused; no new component/dependency/stylesheet.

Backend reads the existing Browser Run usage counter before acquisition. The current Workers Free budget is600 browser seconds/day; exhausted usage maps to browser_quota without acquiring Chrome, including providers' generic rate-limit messages. This does not increase capacity or change plans. A paid-plan change would require revisiting this Free-plan guard.

Validation:6 mocked handler checks pass; production Angular build84 prerenders passes with existing warnings; one intercepted built-Chrome check at1440/390/320 verifies both links, safe href/rel, keyboard focus, no overflow and no resubmit after exhaustion. All QA INTERNAL before startup; zero live browser scans. Evidence ignored tmp/manual-fallback-receipt.json. Scope is quota/manual UI only; rendering-equivalence investigation is parked and no external-site investigation continued. Next: normal PR/main release and read-only/mocked production UI verification.

## [Larry] SCRUM-215 ? existing Cloudflare execution verified, release pending

Supersedes the standalone Node prototype and incorrect external-host blocker. Existing account Browser Run executes the official pinned browser-compatible Lighthouse13.6 bundle; Worker acquire/script/close lifecycle, sequential fresh contexts in one Chrome, exact desktop/mobile settings, measured JSON summaries in existing R2. No PSI, new npm dependency, host/account/credential, paid plan, fallback score or GitHub production compute. Source/provenance/limits: docs/coffee/controlled-comparison.md and server/coffee/vendor/README.md.

Actual built drawer -> real Cloudflare preview backend -> live Tom John and DJP passes:99/94/100/100 vs99/100/100/100, same Lighthouse13.6/Chrome152.0.7977.64 and actual desktop UA/settings. Exactly one intercepted result with all8 actual scores. QA INTERNAL before startup; collectors intercepted204 equally, not aborted (avoids artificial console errors). Five handler checks, production build84 prerenders and focused analytics checks; existing budget/module warnings remain. Evidence ignored tmp/cloudflare-browser-receipt.json. Preview is not production acceptance.

Free account browser allowance10min/day, shared across account; explicit quota errors, no paid fallback. One session closes on success/error/cancel. Existing consent/internal gates preserved, no experiment activation or unrelated changes. Next: normal PR/main deployment, then one controlled production comparison of the same failing target and exact SHA/report receipt. No further owner approval needed under current release authorization.

## [Larry] SCRUM-215 free-only Lighthouse correction ? November 23, 2026

Owner rejected paid infrastructure; no billing/plan/resource changes. Existing PSI remains the free production runner. Explicit Mobile/Desktop selection replaces connection inference: one fresh concurrent call per site, identical request parameters except URL, four categories. No cache, score adjustment, self-only retry or historical fallback. Actual Lighthouse version, measurement timestamp and stable full configSettings are retained; mismatched/unverified configuration or version blocks a verdict. Both sites' scores remain actual provider output. Local hardware/browser extensions/Lighthouse version and Google runner variance prevent guaranteed numerical equality with manual DevTools.

Provider timeout/generic failure is no longer mislabeled as an unreachable website; a successful peer is retained without a fabricated winner. Cancel/disconnect propagates to both outbound fetches; enable_request_signal explicitly enables Cloudflare disconnect notification on the existing compatibility date. This cannot guarantee Google stops an already queued audit. Existing 130s provider and 5min client safeguards remain. No paid hosted Chrome, new dependency, cookie or chameleon changes.

Validation: 16/16 backend checks including settings/throttling/version mismatch, both-request cancellation and no invented measurement time; 41/41 focused analytics parameter/service checks; production build passes (84 prerenders; existing module-type warning). Built-artifact intercepted Chrome checks pass normal result/all eight scores/explicit mode, retained partial timeout/no winner, and settings-mismatch/no winner; INTERNAL seeded before startup, all collectors intercepted, INTERNAL/denial suppress events. Evidence: ignored tmp/{coffee-tests.log,angular-focused.log,build.log,browser-receipt.json,partial-browser-receipt.json,mismatch-browser-receipt.json}. No claim of live scores or deployment until release receipt. Supersedes pending PR41's failure-handling patch; preserve unrelated work.

## [Larry] SCRUM-219 cookie sprite compression - November 23, 2026

Owner requested cookie compression first, chameleon later. Latest saved direct-run report flags cookie compression (~63,439B potential savings) and conservatory interior responsive sizing (~14,606B), not chameleon image delivery. Current e5ea851 already contains the separate chameleon/sky worker and registered-layer changes; do not repeat that work or claim only two fixed score deductions. Carousel box-shadow animation is also reported; main-thread/bootup/unused-JS checks passed in this particular desktop run.

All13 flavors share one sprite. Preserved original public/assets/rigby/cookies.webp as source/legacy URL; derived cookies-789adb9600.webp using ImageMagick strip/WebP method6/quality65.74,362B?22,664B,69.52% reduction. New content-hash URL avoids stale-cache reuse. Source dimensions256x256, alpha channel pixel-exact, CSS40px frames/160px background and all offsets unchanged; no behavior/storage/tracking change. Full-atlas visual comparison and INTERNAL Chrome rendering all13 frames at DPR1/2 passed; evidence in ignored tmp/cookie-compression/. No new dependency, repeated Lighthouse/build/suite or chameleon edit. This is local/reviewable, not deployed.

Agentic Browsing is Google's experimental Lighthouse category (a11y tree, stable layout, discoverability/WebMCP), with pass-count rather than0?100 score. Our four-category comparison doesn't request it. Concurrent tabs on one machine share CPU/GPU/network, so matched settings alone would not establish a fair simultaneous performance comparison; recommend serial measurements on one controlled host or isolated equivalent workers for actual parallelism. User's parallel-run question does not silently change the runner's methodology.

## [Larry] SCRUM-215 fresh, equal Lighthouse comparisons ? November 23, 2026

James directed two sites tested the same way and results reported through existing GA. Isolated C:/Dev checkout fix/scrum-215-fair-coffee from main 9e567d2; unrelated dirty checkouts and unmerged SCRUM-219/PR39 preserved. Removed independently aged per-site caches, DJP-only retries and seven-day fallback from coffee comparisons. Every requested strategy starts one fresh PSI call per site, same helper/categories/en-US locale/130 s ceiling; only URL differs. Run again starts new calls. Genuine failures stay missing/no verdict, never substituted old scores. Existing approved connection/test choices, solo path, verdict tally, consent/INTERNAL gates and eight score parameters per paired strategy retained. Obsolete fallback notice removed. Successful Worker logs now retain Lighthouse version/settings/environment/warnings alongside score/time; no new dependency, Chrome plugin, GA dimension or scheduler.

Validation: Node coffee 12/12; npm test -- --watch=false 475/475 across 56 files; npm run build passed (84 prerenders, initial 507.42 kB, existing initial/footer/Rigby/dashboard advisory overruns, all hard budgets pass). Built-artifact Chrome fixture verified one coffee_result with all eight desktop category scores and correct verdict, plus INTERNAL and saved denial suppression; all external collectors intercepted and profiles INTERNAL at startup. Fixture/results in ignored tmp/. Own generated build/projection churn excluded. No production score improvement claimed and no shader/carousel changes.

Release via existing PR/main/Cloudflare pipeline follows. Controlled owner-requested live pair: https://danielautry.com/ versus https://djamespoer.com/, one desktop run each with equal PSI request settings. Any live GA receipt will be explicitly QA-attributed, separate from INTERNAL/mock checks. Actual deployment, scores and receipt remain pending this handoff entry; record them in SCRUM-215 before completion.

## Thingamajob LinkedIn guidance — November 18, 2026 (local, uncommitted)

Owner approved desktop copy/paste and mobile screenshot guidance for LinkedIn restrictions, and requested Text / URL / File above the input. Updated the existing jd-evaluation template and styles: all three native mode buttons remain visible above the active input, expose aria-pressed and an emphasized selected state, and retain existing choose()/tracking/input preservation. URL help explains LinkedIn restricts automatic access and directs desktop users to Text and mobile users to File screenshots including requirements/qualifications. Existing screenshot intake reused; no backend/provider changes or paid evaluations.

Validation: five existing focused jd-evaluation tests passed; npm run build passed with 79 prerendered routes. Nonfatal module-type and existing footer/Rigby stylesheet warnings remain. git diff --check passed. Generated build/sitemap/journal churn restored to its clean pre-build state. No browser/axe verification, commit, push or deployment performed. Current source is the OneDrive Desktop checkout at 2ae402a; Git needed --work-tree=. for status/diff (ordinary status reports not a work tree). Do not confuse stale C:/Dev checkout with current source. Preserve existing untracked private/scratch files.

## Editorial HTML adoption and local demo — November 11, 2026 (local, uncommitted)

Owner requested the next HTML pass and a demo. About now uses a single article/editorial-content root, one H1 and two labelled sections instead of three card wrappers; nine paragraphs, links, tracking and hidden-cookie interaction are preserved. Case-study subtitle, writing-index intro, resume intro and homepage intro now opt into editorial-lead; removed the competing homepage lead override and obsolete About flex-card rule. Shared Page remains the sole main owner. Existing materials and carousel behavior are preserved.

Actual local Angular dev-server compilation succeeded (no production/prebuild/release scripts). INTERNAL demo: http://127.0.0.1:4385/about, server launched for owner review. Browser checks pass at 1440/390/320px: one main/H1, zero About cards, exact nine-paragraph comparison to HEAD, no horizontal overflow; doubled root font at 320px also passes. That last check exposed header intrinsic sizing expanding the app grid: bounded fix gives the shell a minmax(0,1fr) column and allows the header logo to shrink to available space. Resume, writing index, portfolio case-study route and home render with one main and no desktop overflow; zero page errors. Desktop screenshot inspected; desktop/mobile previews saved in this chat outputs. No broad suite, dependency install, Jira mutation, commit, push or deployment. Local demo remains running for review. Broader material/garnish design adoption remains separate.

## Shared editorial typography foundation — November 11, 2026 (local, uncommitted)

Owner authorized lean Sass work plus demonstrated component inheritance refactors under SCRUM-133. Existing release checkout `feature/scrum-184-swv-analytics` at 24244ac matches locally recorded origin/main; original C:/Dev root is stale/dirty and was not edited. Prior assessment understated existing font/coast/depth infrastructure; these systems are reused unchanged. Pending handoff notes below are preserved.

Added emitting base/typography module: inherited runtime H1–H6 sizes, lead and pull-quote roles, 70ch editorial prose measure, captions/quotes/dividers. Removed competing page heading/lead scales from About, Article, Article Index, Case Study, Proof Page and Thingamajob Product; retained local geometry and specialized container-sized slide typography. No new fonts/dependencies, theme engine, palette choices, Page changes or carousel behavior changes. This is the typography foundation, not completed site-wide material/art-direction adoption.

Validation: global Sass and all six changed component styles compile; abstracts still emit no CSS. Local browser fixture using installed fonts and compiled global/component CSS confirms matching computed title/deck/H2 roles and no horizontal overflow at 1440/390/320px with default and doubled root font size. Fixture screenshot inspected. These are isolated CSS checks, not a full Angular render or accessibility certification. No build, install, broad suite, Jira mutation, commit, push or deployment. Next: owner review in the running application before broader adoption. Do not conflate this pass with the separately approved slide deployment work below.

## Final standalone card correction — November 11

Owner requested layout-only correction. Home has five independent cards in the existing project list (writing is fifth), no enclosing card. Resume retains three independent download/custom cards without outer card. About's unchanged introduction and two existing headed content groups are separate cards, with page heading outside. All use shared existing surfaces and wrapping Flexbox / space-around / 1rem gap, flexible 20rem basis and 28rem cap. Approved welcome/removals/dashboard placement, cookie trail, links, tracking and routes unchanged.

One production build passed (71 prerenders; existing CSS/module warnings). One quick built-artifact Chrome visual pass at 1440/390 on Home/About/Resume passed card counts, flex layout and no horizontal overflow; six screenshots inspected. INTERNAL before startup; external collectors blocked. No full suite/Lighthouse/new tests. Commit and normal main deployment authorized. Prior uncommitted post-release note below preserved.

## Urgent portfolio cleanup — November 11

Owner-authorized release: exact welcome copy/actions; remove Home construction tape, Thingamajob entry/teaser and deployment grid; reuse Buildometer teaser beside Executive Scrum Brief, stacking on mobile. Home/About/Resume share existing theme card surfaces; resume gains existing hidden-cookie component and appended stable trail ID. Routes, downloads, tracking directives, Thingamajob construction presentation and persistent carousel remain intact. No PDF/dependency changes.

Final production build passed (71 prerenders; existing Footer/Rigby CSS soft warnings). Focused built-artifact Chrome smoke passed Home/About/Resume at 1440/390: overflow, keyboard focus, navigation, removals, dashboard placement, PDF signatures/links and resume cookie component. INTERNAL seeded before startup; external requests blocked. Localhost browser connection unavailable, so built files were served through intercepted responses. No full suite/new tests/Lighthouse. Prior premature build superseded. Deployed source 4ece8620a468885d52a21d1859c9579d7eca7e6f via successful Cloudflare build 99bfd098-9164-48e4-b4f3-dd44eab9de6b; public release marker matches. Production welcome verified, About/Resume HTTP 200. Named buildometer:release-check reports pending-reconciliation against older existing release evidence; no BOM values changed. This post-release note is local only to avoid another deployment.

## Lighthouse Best Practices cookie regression - November 11

User-supplied Lighthouse 13.5.0 report is 96: inspector-issues lists Cookie warnings on SWV iframe/assets. Reproduced the exact URL pattern with an existing SWV cookie without SameSite (WarnSameSiteUnspecifiedCrossSiteContext). Credentialless isolates the public scene from standalone cookies while preserving eager mounting, fixed attribution URL, fragment and live scene initialization. One static iframe attribute changes; no child deployment or analytics changes. Both existing SWV tests pass; production build passes (70 prerenders, existing soft CSS/module warnings). INTERNAL local Lighthouse 13.5.0 with the reproducing cookie scores Best Practices 100, inspector-issues passes. Clean profile alone did not reproduce; seeded-cookie verification matters. Deployed production commit 08ad62835e464c41af990964eda638b45d0054e2, Cloudflare version 83fa6021-b5b8-42bf-9aed-6e1b55fa873b. Fresh live Lighthouse 13.5.0 at https://djamespoer.com with the reproducing existing SWV cookie: Best Practices 100, inspector-issues passes with no items. Today's automated Scrum brief was preserved by rebasing onto 5c05765 before rebuilding. Named buildometer:release-check completed: pending-reconciliation against the already-recorded November 7 release; no BOM changes made. Generated build source churn excluded.

## SCRUM-184 DJP implementation ready for review - November 10

Branch feature/scrum-184-swv-analytics in .worktrees/swv-slide-release, based on production 3c49e0f. Exact contract agreed with Claude via James and confirmed in Claude's durable child receipt: embed_source=djamespoer.com, embed_surface=home-carousel|project-hero, preserve #swv-embed-stage; no UTMs/postMessage. DJP chooses the fixed iframe URL once and retains preload/identity. Existing filtered analytics adds passive carousel_exposure only for active, >=50% visible, foreground Home SWV; existing consent/internal/host gates and in-memory root-document dedup. Genuine trusted outbound SWV intent uses external_project_click. No new identifiers/storage, pageviews/session startup, consent controls or dependencies.

Original joint 0!==1 was a fixture bug: its inherited about:blank hook re-marked the positive parent INTERNAL. Hostname-scoped seeding plus marker precondition fixes it; the old-hook negative control fails as expected. Child startup pinning also invalidated assumed offscreen state; fixture now waits for load/pin/fonts and asserts real geometry, not an arbitrary scroll call. Expected exposure assertions unchanged. Full focused rerun: 75/75 tests, six files. Build passed, 70 prerenders / 488.52 kB initial / 123.91 kB transfer, hard budgets pass; existing soft CSS/module warnings. Joint local-artifact Chrome: 12/12 scenarios (four DJP, eight child) including consent/internal, actual exposure once, persistent child document/URL, SPA/pageview/outbound behavior, framed suppression and standalone consent. Positive profiles use explicit memory-only intercepted transport; demos stay INTERNAL. Claude separately reports 21/21 child cases and a failing untouched-child control.

Contract/reproduction: docs/analytics/scrum-184-contract.md; sanitized summary: scrum-184-verification.json; executable joint fixture: scripts/review/verify-scrum-184.mjs; ignored logs tmp/scrum-184. Own generated build churn excluded; unrelated/rejected work and SWV source preserved. No push/deployment. Production collector evidence and fresh Lighthouse Best Practices 100 remain closure gates after authorized child-first rollout. SWV's edge Cloudflare beacon still counts infrastructure embed loads; Claude's optional framed-aware beacon patch/dashboard switch is not applied and requires a separate owner decision. No production/BOM/Cloudflare changes made.

## Homepage carousel selection - November 10

Owner requested removing IPS, Buildometer, Thingamajob and EXL only from Home's carousel, retaining their respective page heroes. Branch fix/home-carousel-selection from origin/main 2914e4e, existing C:/Dev/djamespoer.com/.worktrees/swv-slide-release checkout. Home filters those four IDs before both initial deck creation and runtime shuffle; shared registry, destination heroes, assets, other homepage sections and SWV persistence/preload remain intact. No rejected homepage rework included.

npm run build passed: 70 prerenders, 486.36 kB initial / 123.48 kB estimated transfer, hard budgets pass; existing CSS/module soft warnings. Built homepage inspected: exactly 13 slide IDs, all four exclusions absent. No additional unit/browser/Lighthouse run for this bounded data-selection change. Generated build churn excluded. Local implementation only; no push/deployment requested for this change. No cleanup or unrelated/protected work touched.

## SWV slide-only release - November 8

James explicitly authorized fixing and deploying this slide only. Isolated branch fix/swv-slide-lifecycle / checkout .worktrees/swv-slide-release starts at current production a7fe90d; no rejected SCRUM-182 commits/copy/cards/removals are included. Root and rejected review checkouts preserved.

Reproduced production restart: scrolling away removed the iframe (count 0); return lost child identity. SwvSlide now mounts once with the same URL and eager loading. A default-off CarouselSlide preload flag, enabled only for SWV, bypasses mobile deferral and keeps an inert, transparent, full-size slot before/between turns. SWV hydrates immediately. Visibility:hidden was tested and rejected because it prevented child initialization; opacity:0 preloads the actual scene. Child keeps responsibility for user pause, offscreen/hidden suspension and reduced motion. Carousel pause does not control the van. Iframe fills/clips a real 3:1 parent, no negative offsets.

Live SWV version 2026.11.08-2 / 64615a4 verified. Parent viewport/child canvas/hero match at 1278x426 desktop and 356x119 rounded mobile. INTERNAL browser checks pass: preload to live is-ready scene before first reveal; one document/iframe/window/canvas across repeated whole carousel cycles, scroll-away/return, actual hidden/visible tab transitions; user van pause preserved; parent stays at 200 during reveal; scoped carousel axe zero; no page errors. Multiple real theme arrivals observed without resets. Separate OS-reduced-motion profile verifies both parent and cross-origin child preference, disabled carousel and stable canvas. Initial CDP media-emulation and element-only screenshot assertions were harness limitations; real OS-profile/viewport captures resolved them. Google transport blocked during final QA; all origins INTERNAL before init.

npm run build passed (68 prerenders, 486.33 kB initial / 123.54 kB estimated transfer), existing soft CSS/module warnings; all hard budgets pass. Focused carousel spec: 28 passed, including inert preload identity across turns. Repeat commands and evidence: docs/release/swv-slide-2026-11-08.md and ignored tmp/swv-slide. No Lighthouse/full-suite/install/cleanup.

Claude coordination recorded on SCRUM-182 comment 10405: live child still uses scrollIntoView in its existing anchor pin, so ancestor scrolling on later child resizes remains a child-side risk. No SWV code was changed or deployed by Larry; tested scroll/reveal/cycle path is stable. Release via normal main/Cloudflare pipeline is authorized; live receipt and named BOM release check follow verification. No BOM scope/credit change authorized.

## Owner-approved production release ? November 7

James authorized release after softer, curved ocean refinement. Straight stripe layers replaced by a small decorative SVG curve mask; opacity/travel reduced, independent 38s/27s movement. Sky unchanged. Final build passed (486.18 kB initial, 66 routes); desktop/mobile actual curved asset, movement, reduced-motion stop, footer axe zero and zero Google requests passed. Prior eight-theme contrast/shadows and focused functional/unit evidence remain valid. Evidence: tmp/overnight/water-release/. All reviewed 179/181/180 changes and accessibility-button correction included. No protected/unrelated material touched. Push through main/Cloudflare authorized; production receipt and named post-release BOM check next. This supersedes earlier local-only hold below.

## Owner refinement ? button depth and ocean movement, November 7

Native buttons now reuse existing theme elevation, with a shallower pressed state; disabled/menu/character exceptions and forced colors remain deliberate. Water has two gentle independent drift/ripple layers (14.7s/8.7s), both bounded above copyright and stopped by reduced motion. Approved sky unchanged.

One build passed (486.18 kB initial, 66 routes; Footer warning now ~6.70 kB, below 8 kB hard limit; other existing warnings retained). Focused INTERNAL browser check verified 8 distinct theme shadows, both water layers changing, reduced-motion stop, desktop/mobile keyboard focus/Cookie Jar, copyright region clear, scoped axe zero and zero Google requests. Receipt/screenshots: tmp/overnight/button-water/. Same local URL/branch; no push/deployment. Next owner local review.

## Owner refinement ? footer and typography, November 7

Same local review branch/demo, no deployment. Removed footer content card; controls/copyright sit directly on water. Copyright is 700 white on a bounded dark-water mix; reflection artwork ends above it, including expanded content. Shared buttons and nav labels bold, with inherited-font exceptions covered. Daylight header cover now starts at 78% and reaches only 25% opacity; nighttime cover retained.

One refinement build passed; focused real-browser check passed all eight themes x desktop/mobile: minimum copyright contrast 9.08:1, no card background/reflection overlap, all button/nav labels 700, cookie buttons bold, footer axe zero, no Google requests. 390/1024/1440 widths have no overflow. Day/night footer and daylight header inspected. Prior valid functional/32-unit evidence retained; no redundant full suite. Logs/screenshots/receipt: tmp/overnight/footer-refinement*. Review URL remains http://127.0.0.1:4379/; next action James review, no automatic deployment.

## November 7 morning review ? SCRUM-179 / 181 / 180

Completed local sequence on feature/scrum-179-181-180-overnight, existing C:/Dev/djamespoer.com/.worktrees/scrum-171-buildometer; no new worktree/dependencies. Waterfront 3acad92; sky 91543df; Home/About 032d1e0 + c8ecacd; local review tooling 8a9d2e2. Retains 69a2041 accessibility reveal/focus correction. No push/deployment; James reviews next.

INTERNAL demo: http://127.0.0.1:4379/ and /about. Restart from that checkout with npm run demo:morning (currently loopback PID 9444). Local-only top review strip selects eight palettes and seeks/plays dawn/dusk/night effects; absent from public build. Exact commands/inspection steps: docs/morning-demo-2026-11-07.md.

Final build passed (66 routes; 485.50 kB initial), 32 focused tests passed with INTERNAL setup. Integrated desktop/mobile eight-theme, scoped contrast/axe, keyboard/focus, Cookie Jar/Policy, denial/reload, INTERNAL/no-Google and reduced-motion checks passed. Final Home layout/encoding and accessibility-statement regressions verified. Initial discovery hit known unrelated authored-studies TS2339 blockers; explicit focused includes passed. One rebuild addressed actual visual findings; no broad suite. New warning-only Footer/Home CSS budgets (~6.02/~4.06 kB), existing Rigby/module warnings; below hard budgets. Evidence retained in ignored tmp/overnight (~18.3 MB). Local provider requests intentionally return 503; no paid evaluation/public event receipt claimed.

No known incomplete implementation requirement; owner aesthetic approval/release outstanding. Existing 4371 preview retained; root dirty work/untracked assets and all protected step2/OneDrive material untouched. No cleanup, moves, deletes, installs, scope/point credit or production changes. SCRUM-177 untouched. Next: owner local review; do not deploy automatically.

## Accessibility statement visibility correction ? November 6

Branch fix/accessibility-statement-visibility. Reproduced live: footer button sets expanded=true and renders statement below viewport (heading starts near 596px in a 600px viewport), with no focus/reveal feedback. Handler was active; content placement made activation appear inert. Fix uses signal state and after-render heading focus/reveal, with Close/Escape returning focus to trigger. Existing statement prose and other footer controls preserved.

npm run build passed (existing module-type/Rigby budget warnings). Focused real-browser regression scripts/accessibility/validate-statement.mjs passed at 1440/390x600: pointer/Enter/Space, visible focused heading, Close/Escape focus return, scoped footer axe zero. All QA INTERNAL before initialization. Broad suite not repeated (known unrelated authored-studies TS2339 blockers). Local demo http://127.0.0.1:4371/about ? footer. Fix committed locally for owner review; not pushed/deployed. No BOM scope/points change; SCRUM-177 untouched.

## SCRUM-174 r?sum? correction ? November 6

Branch fix/scrum-174-resume-rework. Both revised DOCX/PDF derivatives lead with current independent projects and use the exact owner career-pause line (comment 10382). Original prose/facts otherwise retained. Actual page counts: short 2, long 6; no fixed page targets. Exact approved selector titles/order; stable download URLs. Private master/catalog updated without deleting history. James explicitly authorized the protected TEST LoT addition. Applied one private R2 source plus one canonical fact; canonical consumer count 287 to 288, all 287 prior rows byte-for-byte equal as parsed records, exact statement/source hash verified. No fabricated human review or paid model call. Receipt: docs/resume/scrum-174-canonical-receipt.json.

Production build and INTERNAL desktop/mobile selector/download/keyboard/scoped axe checks passed; full details and hashes in docs/resume/README.md and scrum-174-2026-11-06.json. Known unrelated full-suite TS2339 blockers reused; no new broad audit. Public correction deployed as be025d216f1e95b9eed0ac3c3a7c50039d777432; Cloudflare pipeline succeeded, activation 5ea0604b-7db6-4445-bbac-2e5a5a900bdd at 2026-11-07T01:27:14.533016Z. INTERNAL production selector/PDF hashes verified; zero analytics requests. Receipt: docs/resume/scrum-174-production.json. Required npm run buildometer:release-check returned pending-reconciliation against this newer release; no scope/points/freshness changed. Canonical correction now verified; no BOM membership/point credit assigned by this maintenance. SCRUM-177 remains untouched.

## SCRUM-102 original frame/full-cast rework — Nov 5

Owner chose existing 1664x936. Removed apron extension. Native silhouette spacing,
solid table exclusions, supported streets/roofs/fixtures, reference large-character
proportions, cached alternate packing with relocation. No two-torso cap or accepted
capacity reduction. 24 independent native-pixel desktop/phone draws all retained
50/50, zero overlaps/table intrusion/frame clipping; 10 focused tests passed.
Mean local layout 1.45s, max3.19s. See rewritten docs/creative-town-spacing-scrum-102.md.
Previous prototype notes below are historical and superseded.

## SCRUM-102 owner rejected density/scale — November 5

Uncommitted prototype in this worktree is incomplete and unapproved. Preserve
c5b65e7 as checkpoint. Owner requires full/lively density, no clumping, no table
occlusion, credible proportions (especially Scoob/Shag and Marmaduke). Shared
height cap and capacity exclusions rejected. Current prototype 42–43/50 is not
success. Geometry question pending: original dimensions or deeper plaza. See
updated docs/creative-town-spacing-scrum-102.md. Nothing pushed/deployed.

## SCRUM-102 — spacing review, November 4

Existing fix/scrum-102-town-personal-space worktree; prior uncommitted hero/placement
backed up before editing. One placement pass covers every rendered cutout; no table
clipping, overlapping residents or exposed torso poses. Cached native bounds, sliced
work and progressive publication; original selector/manifest unchanged. Final 500 seeded
real-scene draws (1440/390): all violation counters zero; 20–25 visible, capacity
conflicts explicit; two external torso fixtures maximum. Ten focused tests and production
build pass. Lighthouse 56→73 Performance, Accessibility 100; LCP remains slow.
Review/limits: docs/creative-town-spacing-scrum-102.md and Jira receipts. Pose capacity
remains SCRUM-103; safe signature motion remains SCRUM-105. Nothing pushed/deployed;
wait for James's explicit "Push and deploy". Root checkout untouched.

## SCRUM-102 Creative Town personal space — November 4, 2026

Local branch fix/scrum-102-town-personal-space (tmp/scrum-102-personal-space),
not pushed or deployed. Hero placement is now a rule, not hand-nudged slots:
public/creative-town-hero/placement.js packs roaming cast by visible (alpha)
bounds with a 22px world gap from everyone, every prop (incl. painted chalkboard/
planters) and each table's NO TRESPASSING zone (tabletop, legs, floor between,
seated players). Feet stay on a walkable plaza polygon; opaque planters may not
cover anyone. Tables slide sideways (each keeps its own gap) to fit core cast.
Players behind a table are clipped at the tabletop edge read from the SVG; short
front players who would stand between the legs are seated behind instead. Torso
spectators are dropped. Capacity overflow is removed and reported
(data-capacity-conflicts) per the owner rule. scene.js/scene-data.js unchanged.
Final 30 browser draws: 0 spacing/zone/frame violations, nobody under or
behind a table, tables always apart, pig 30/30. Known capacity limit: ~16 of 47
drawn cast don't fit per draw (mostly small extras; donkey missing 7/30,
sanitation can 10/30), and the committee-to-yak-queue span (~760px) is too
narrow for two tables plus gaps, so one table still sits within 22px of the
committee or queue in every draw. Owner decision pending: cast target vs.
table/committee footprint. Pre-existing ~1s hero long task (main) is ~0.7s now;
solver runs time-sliced. ng test still fails to compile on the untouched
authored-studies.spec.ts (pre-existing); build passes.

## Inline navigation icon balance — November 4, 2026

Header social marks now use the shared 18px action-icon alignment slot and the
same 8px icon/label gap and standard nav-menu-item row height/font as Resume and
Contact. LinkedIn/Bluesky optically render at 16px; X/Facebook at 18px. Their
official silhouettes are preserved. Footer button sizing and BEDLAM composition
are unchanged. Nav remains plain static icons with native links/focus behavior.

# Instance styling boundary — November 4, 2026

BEDLAM has no CSS gradient or theme-name branch. Callers provide sky star artwork
through --bedlam-star-field. Navbar owns its fade; its next visual tweak is separate.
Root themes set instance plane tokens to invert solid/material regions. Opaque
mask plane uses a uniform SVG pixel, not a gradient. One logo mask, one button,
one BEDLAM field; dimensions and interaction states remain unchanged.

---

# One-mask composition correction — November 4, 2026

Supersedes the intermediate separate negative asset/API below. One logo SVG per
service, one container, one BEDLAM field. The same mask defines complementary
regions using CSS exclude composition. Positive: solid logo, BEDLAM outside.
Negative: BEDLAM inside logo, solid outside. Root theme swaps the two planes.
No negativeMask input or negative SVG set. Geometry and interaction states stay
48px buttons / 24px glyphs / 12px gaps / zero padding.

---

## SCRUM-165 — local review, November 4

feature/scrum-165 in tmp/scrum-165, based on 57d8a71. Reusable Bedlam masks,
confirmed LinkedIn/X/domain-Bluesky footer + About links, hidden Facebook,
profile analytics and owner-directed Teetotaler/no-motion preference behavior.
Header default retained; contained selector isolation and raster cost corrected.
63 focused tests pass; full suite blocked by existing case-study TS2339 errors.
Production build passes (63 prerenders), only existing Rigby warnings. Lighthouse
89/100 to 90/100; contrast bound 3.89:1. Full receipts/limitations in
docs/scrum-165-review.md and Jira attachment. Owner review pending. Nothing pushed
or deployed; wait for James's explicit "Push and deploy". Root checkout untouched.

## SCRUM-106 comment10278 - approved Monty Python addition (November 1)

Read the issue and all3 comments. Inserted the supplied YouTube clip and exact
approved paragraph after the image-generation failures, before The Stupid Awards.
Original article, hero, scene.js and scene-data.js remain unchanged. Addition
archived in docs/articles/approved/creative-town-scrum-106-10278.md. Existing
CaseStudy/Creative Town styles wrap a native lazy560x315 responsive16:9 iframe;
meaningful title, fullscreen, native keyboard controls, no autoplay permission.
All33 supplied timestamp/dialogue cues live in creative-town-video.content.ts
and appear once in a visually-hidden reading-order transcript; no transcript UI
or duplicated aria-describedby text. No new runtime animation/dependency/GA logic.

Verification: existing article/selector integrity2/2; focused component1/1.
Production build passed59 prerendered routes, only existing Rigby style warnings.
One built-page Chrome session1440/390: video1183.98x665.98 and310x174.375, no
overflow/page errors, native Tab reaches Play video, all33 cues exposed in the
browser accessibility tree, scoped axe0 violations. No manual spoken-screen-reader
session claimed. Initial YouTube requests0; lazy iframe loads after scrolling.
GA blocked; video not played. Screenshots/results: tmp/swv149/ct-video-*.
Main/Workers Builds release authorized by James; production receipt follows.

## SCRUM-149 PROD receipt - November 1

James explicitly approved push/deploy. Main/implementation:
96589f3d491f190dfe07f97fa9b0042f57e1e185. Workers Builds succeeded:
f3296acc-4be2-4a1b-b8e6-dd9f3ba185fc. Worker djamespoer-com version
74073824-d1f8-40af-ae63-75e00f56f995 at100%; deployment
d4e5177b-a6f6-41b6-a10c-828a9500154c (2026-11-02T02:31:34.776Z).
Live /case-studies/shady-white-van returns200. One browser session1440/390:
one H1, all190 manuscript paragraphs, correct canonical/nav order, responsive
3:1 iframe, no overflow/page errors; scoped axe0 violations. GA blocked.
Known upstream keyboard-framing issue remains as recorded below. Ready for
James's PROD review. Receipt-only local documentation; no second deployment.

## SCRUM-149 - Shady White Van approved manuscript and live exhibit (November 1)

James supplied the complete manuscript via swv-approved-article.md and explicitly
approved PROD release on November 1. Archived under docs/articles/approved/
shady-white-van-scrum-149.md; original SHA256:
603089f22f55f5c44013389d6f5fae461a411d2b6285d0c2c0ba2e5891fee0e3.
Formatting only: exact headings, emphasis, quotes and paragraph order retained.

New lazy route /case-studies/shady-white-van uses the existing CaseStudy shell.
Case Studies links SWV immediately after Creative Town. Shared SwvSlide supplies
the fixed https://shadywhitevan.rocks/#swv-embed-stage 1200x400 native iframe in
the carousel and article. It mounts only when active/in view/document visible;
unmounting releases the embedded browsing context. Native child controls remain
keyboard-accessible; no SWV code, camera, zoom or geometry bridge changes.
Public registry supplies canonical/index-follow/CreativeWork schema and sitemap.

Verification: manuscript fidelity 1/1, header/carousel 42/42; production build
passed, 59 prerendered routes; initial 475.74kB /119.62kB estimated transfer.
Only existing Rigby 5.52/7.14kB stylesheet warnings. Existing route suite:
13 passed, one stale routes[0] assertion fails because of the dev-only demo route;
left unchanged. Prerender has one H1, all 190 prose paragraphs, correct canonical
and sitemap entry. No paid evaluator or image generation. Release/live receipt
will follow the established main/Cloudflare Builds pipeline.

Known upstream embed issue: Tab can reach SWV header/footer links and scroll its
3:1 view away from the van. Do not hide native keyboard access as a workaround.
Article has a separate native link to the full SWV site. Owner PROD review follows.

# AI Engineering Handoff

## SCRUM-106 production release approved - October 30

Owner accepted live hero and authorized production, specifically adding Creative
Town under Case Studies between Thingamajob and EXL and ensuring the sitemap.
Header now uses that exact order; /case-studies/creative-town was already in the
public page registry and sitemap. Existing /creative remains unchanged. Embedded
scene now has an explicit /creative-town-hero/ base so Cloudflare clean-URL
redirects preserve relative JS/artwork URLs. Selector integrity check normalizes
Git CRLF/LF only; source code/manifest remain unchanged.

Final build passed56 routes; initial475.21kB /119.50kB estimated transfer. Existing
Rigby stylesheet warnings7.14/5.52kB remain below hard budgets. Header15tests and
copy/selector/standalone-packaging4tests pass. Built1440/390 checks pass: actual
nav click with correct order/current state, exact199 approved text blocks,3fresh
47-cast draws per width, active animations,0 visible demo controls,0 unresolved
protected yak/sign placements, correct canonical, no overflow/page errors and
reduced motion. GA blocked. Prior2 unchanged shared CaseStudy ID test failures
remain recorded; no unrelated fixes or dependency changes included. Production
pipeline receipt and live results follow deployment.

## SCRUM-106 live hero correction - October 30

Owner rejected the static export: it removed the existing animations and fresh
snowflake draws. Removed all3 still hero files. Hero now embeds the saved staged
scene, its original scene.js and scene-data.js byte-for-byte, and existing WebP/
SVG assets. Only header/footer/detail-dialog presentation is hidden. Article and
/creative remain unchanged; target remains /case-studies/creative-town.

Existing scene placement only reserved limited roles, so extra cast could enter
the yak queue/showbill. Hero-only presentation adapter checks visible alpha bounds
against yaks, showbill and plans; reuses existing roam/role slots and ranks other
occupied artwork. Ground-only cast retain ground-level slots. No cast-selection,
pool, relationship, count, seed algorithm or animation implementation changes.
This is targeted yak/sign exclusion, not a claim of collision-free compositions
for every possible draw. Existing intentionally grouped artwork stays intact.

Live source refreshed through8 distinct draws:47 cast each,3-4 CSS animations
plus existing animated can asset,0 visible controls and0 unresolved protected
placements. Embedded page1440/390:3 distinct reloads each, no yak/sign exclusion
failures, exact199 approved article blocks, responsive16:9 hero, no overflow or
page errors. OS reduced-motion pauses CSS and selects the existing still can.
Original selector/manifest hashes and approved-copy tests pass; render-packaging
checks pass4total. Build initially exposed standalone iframe HTML being treated
as Angular output; narrowly excluded this one static document, tested, full
npm run build then passed. Two pre-existing shared case-study test ID assertions
remain as previously recorded, unchanged. Final static adapter filter browser-
verified after build. Same local preview4406 remains running; not pushed/deployed.
This entry supersedes the prior static-hero acceptance notes.

## SCRUM-106 approved Creative Town case study - October 30

Owner scope: approved article verbatim plus latest assembled scene hero only.
Owner selected /case-studies/creative-town; existing /creative is unchanged.
Article from SCRUM-106 comment10224 preserved as approved Markdown and formatted
HTML, excluding only the administrative approval heading and implementation note.
Exact requested heading and all article prose/emphasis/table retained. Direct
Jira-body comparison and source SHA/199 rendered-text-block equality passed.

Uses existing CaseStudy component and editorial layout. Hero is a clean static
viewport export of the latest parked demo at2026-10-28/o/outputs/creative-town-staged:
89 available/47 selected, responsive480/832/1664 WebPs,16:9 full uncropped town.
Existing scene, assets and selector unchanged; no controls/debug UI/runtime copied.
No new dependencies, global styles, nav/carousel changes, Rigby or Town behavior.
Added route/public-page registration/sitemap entry required to serve the URL.

Validation: npm run build passed56 prerenders. Approved-copy Node check1passed;
existing case-study/validation tests21passed,2failed; metadata5passed. The same
2 no-ID assertions also fail on unchanged baseline because shared CaseStudy
already includes a hidden-cookie ID. No unrelated test changes. Existing Rigby
stylesheet warnings remain below hard budgets. Chrome1440/390 passed exact
rendered article, loaded responsive hero, no controls/cropping/overflow, one h1/
main, no page errors, scoped axe0. Both screenshots inspected. Mobile uses73,340B
hero; desktop593,884B; intermediate206,514B. Local isolated branch only; no push,
deployment or broader Town work. Changed files and baseline failures to be reported.

## SCRUM-148 Sit versus relocation-hop priority - October 30

Initial seated-mask releasefc9f795 passed pipeline76d2c2fc-65fc-4395-81d0-fc9cc6fa706b;
Workerf15f491b-389a-426b-970f-27d0680ea3b0 at100%, deployment
2e945ede-be27-4da2-87eb-00e8a9aa01f3. Live automatic sit had the correct mask.
Live commanded Sit exposed a second interaction: in-flight relocation hop CSS
overrode the sitting body's atlas pose while its tail remained sitting. Hop
CSS now excludes explicit data-trick states. Compiled Chrome CSS check passed:
Sit uses corrected contour/no hop animation; removing trick retains jump-poses.
Final production verification follows the incremental release.


## SCRUM-148 seated duplicate-tail correction - October 30

Owner screenshot reproduced: sitting body mask removed the upper original tail
but retained its base along the ground beneath the animated overlay. Extended
the mask around the seated rump below the tail root. No atlas, tail timing,
resting mask or motion changes. Applies to idle sit and commanded Sit. Chrome
rendered and visually inspected all8 wag poses in both facing directions;
one tail, no ground extension. npm run build passed54 routes; existing guide/
greeting stylesheet warnings7.09/5.52kB below hard budgets. CSS-only correction;
prior focused behavior tests reused. Release receipt follows pipeline completion.


## SCRUM-148 approved release - October 29

Owner accepted the current Rigby pass and directed release. Supersedes earlier
local kiss/audition notes: auditions removed; Doghouse uses reusable global
closed disclosure styling; no hover backing shape; keyboard focus retained.
Kiss uses the authored single tongue and close duck/weave. Blue cookie circus,
unhurried settling, pointer facing, eight drawn tail poses and living-light
sprite shadows included. Per-frame sprite bounds and discrete frame jumps
exclude atlas neighbors. Resting body contour preserves back fur while removing
the old tail; enlarged original/body/composite comparison inspected.

Final npm run build passed: 54 routes, initial474.84kB /119.25kB transfer.
Guide/greeting CSS warnings7.07/5.52kB, below8kB hard budgets. Reusing prior
13 focused Rigby tests; final CSS compiled and Chrome frame sampling passed,
including reduced motion. No paid evaluations or analytics traffic generated.
Tail asset12,614bytes; provenance docs/rigby-tail-wag-provenance.md.
Released commit171318294c44bcda90e31f2f546e1d56d716f374 through existing
main/Workers Builds57cc59a5-ffff-4146-8e06-b71d8177a8d9 (success).
Worker8f96c110-9912-4bb5-ac06-59ac1af89705 at100%, deployment
57ac604e-04cd-4e95-b60c-9a7f9a1d2986,2026-10-29T23:25:29.330662Z.
Production exact tail asset SHA256 verified. Chrome1440/390 natural idle/rest,
single tail800ms, fur contour, greeting hides roamer, single authored tongue,
reduced motion, no overflow or page errors passed. Both widths verified on Cookie
Policy, away from intentional uncollected-cookie excitement. No GA traffic.
Creative Town remains paused outside the separate un-reproduced collision report.

## Local Rigby resting-tail correction - October 29

Owner reported an extra stick/second tail during the otherwise approved resting
wag. Enlarged Chrome rendering of body alone reproduced a detached upright
remnant of the original tail. Corrected only the resting body's polygon mask;
The first rectangular fix also clipped back fur and was rejected. Replaced it
with a stepped contour following the tail/back junction. Compared original,
masked body and combined sprite enlarged side by side; back tuft silhouette
restored without the detached old tail. Kept the added atlas, alignment and
800ms wag unchanged. Re-rendered
composite confirms the upright remnant is absent. Local only, not deployed.
Walking/excited/circling/greeting-run sprite timing also now uses steps(1,end),
removing intermediate half-cells. Chrome sampling confirmed whole walking cells
and reduced-motion animation:none. This does not establish that every reported
split-avatar occurrence shares that cause. Broader visual acceptance remains open.

## Local Bedlam night accents and softer Rigby kiss - October 29

Owner asked for random night twinkles, a faint comet toward the logo instead of
the sweeping night cloud, and a shooting star before the sunrise wipe. Existing
CSS star pattern remains. The second existing canvas slot draws random-phase
star glows, a slow faint comet, and a separate fast streak. No new assets,
dependencies or animation loop. Thin accents use a capped1600px-wide crisp
buffer; cloud noise retains its small buffer. Night cloud/orb sweep is subdued.
Day overlay clears; pause/hidden/offscreen/reduced-motion controls remain.
Shared living clock publishes the sunrise deadline (normal) or exact scrubbed
progress (demo). Streak runs from1.6s to0.2s before sunrise at normal speed;
short demo spans scale the cue. Teardown clears cue metadata, so static themes
never inherit a stray wipe cue. Local demo: http://127.0.0.1:4317/demo/dusk-to-dusk
Night near10% of slider; pre-wipe star around19.7% at default180s cycle.

Owner then rejected the camera kiss as screen-eating. Face peak was3x with a
full black lens cover. Removed blackout, bounded face to1.35x (under173px),
added a decorative floppy pink SVG tongue and tiny slobber drops. No new raster
assets. Existing greeting choices, skip, one-avatar contract and reduced-motion
fallback remain. Preview via Rigby's Doghouse -> Meet Rigby Decaf Poer.

34 focused theme/Bedlam/Rigby tests passed. Build passed:54 routes, initial
473.62kB/119.05kB estimated transfer. Guide/greeting stylesheet warnings remain
6.42/5.39kB against4kB warning threshold; no hard budget failure. Chrome1440/390
verified evolving night pixels, controlled pre-wipe cue, daytime/reduced cleanup,
no sky page errors, bounded kiss and tongue, no blackout, dialog axe0 and no
overflow. Screenshots inspected; crisp overlay rechecked after buffer tuning.
Both changes saved locally with pending circus/Doghouse review; not pushed or
deployed. Owner visual acceptance remains pending. Creative Town stays paused.

## Rigby's Doghouse accordion - October 29

Owner asked to hide all bottom-of-page Rigby UI in a collapsed accordion named
Rigby's Doghouse. Native details/summary now contains cookie count/status, clues,
trail navigation, all controls and development auditions. Live collection
announcements remain outside collapsed content. Existing #rigby-controls target
is inside the details so native fragment navigation can reveal it. Summary uses
the shared visible keyboard-focus treatment and a doghouse icon. Local only,
part of the pending circus review; no production release requested this turn.
11 focused tests and build passed. Built Chrome1440/390 verified default collapsed,
Enter/Space toggle, visible focus, all9 controls, native #rigby-controls fragment
reveal, live status outside details, axe0 and no overflow. Open Doghouse to access
the local Full blue cookie circus audition button.

## SCRUM-148 local blue-cookie circus follow-up - October 29

Owner-directed local animation pass; not pushed/deployed. Rigby canon: a silly
goldendoodle, top of his class at Teddy Bear School before James got him,
Certified Gold Star. Recorded in docs/rigby-cookie-dances.md and introduction.

A collection hulks orange Rigby blue once, then cycles all13 dances in blue with
crumbs/nom bubble until scrolling restores ordinary following. Existing atlas
plus lightweight hue/pose/effect animation; no new raster assets/dependencies.
Flights reach112 logical pixels (168px desktop) when viewport headroom permits.
Pointer determines desktop orientation; cookie direction remains the fallback.
After activity:5s standing/panting,5s sitting/wagging,3 circles over2.7s, then
resting/wagging. Renewed activity cancels settling. Doghouse hover/focus cue
replaces the generic rectangle; No thanks has a doghouse icon. Play says exactly
"Yay! let's go find some cookies! follow me!" and stays visible3.2s.

Normal celebrations may briefly cross content on dense screens; scrolling ends
them. Ordinary resting still requires whitespace. Explicit reduced-motion,
pause and background controls remain honored. Reduced-motion static portraits
can stay hidden where no safe sprite-size resting spot exists.

Local preview http://127.0.0.1:4317/?rigbyAudition=1 - enable Rigby, then
open Rigby's Doghouse and choose Full blue cookie circus. Preview leaves collected cookies unchanged.
16 focused tests passed; build54 routes, initial473.23kB/118.92kB estimated
transfer. Rigby guide style warning grew to6.24kB (4kB warning threshold),
greeting remains4.89kB; no hard budget failure. Built Chrome1440/390x1000 and
dense390x900 exercised real collection, routine advancement/blue persistence,
crumbs, pointer facing, pause/resume, scroll cancellation and full settling/three
circles. One atlas request and0 page errors per normal run. Greeting at1440/390
had scoped axe0, one avatar, exact copy, no overflow; screenshots inspected.
Desktop reduced-motion static dance verified. Development full-circus preview
verified without jar changes. No paid evaluations/GA test traffic.
Creative Town stays paused. Owner visual acceptance of this new pass is pending.

## SCRUM-77 theme selection moved to footer ? October 29

Owner approved moving Theme out of primary navigation beside Cookie Jar.
The existing choices/icons now use a footer disclosure that opens upward within
viewport bounds, with selected aria-pressed state, Escape/focus return, outside
pointer dismissal and focus-leave closure. Default local-time living theme stays
active from app-shell initialization, independent of deferred footer hydration.
No new assets/dependencies or palette/clock changes.22 focused header/footer/theme
state tests passed; build passed with54 routes and initial473.23kB/118.92kB
estimated transfer (existing Rigby style warnings). Built Chrome1440/390 checked
all9 choices, header removal, keyboard Escape/focus, panel bounds/no overflow,
footer axe0 and visual screenshots. Production repeated those checks at both
widths successfully with GA blocked. Released70a7abcfec3fcbf151f726eab769d676c2f2fd49;
Workers Build42acb31d-199f-4d71-9363-708a2e0a1a2d succeeded. Active Worker
f78596e4-d79a-4542-b43d-835cabf95b81 at100%, deployment
2dda7fcd-ff7b-40c5-871d-4502d5d8107f,2026-10-29T18:38:06.040913Z.
Creative Town remains paused and unrelated work preserved.

## SCRUM-77 sky retained across theme selections ? October 29

Owner clarified that switching static themes must retain the approved sky Bedlam.
Removed the Dusk-only renderer gate and kept sky tokens active for every selection.
Each static theme holds its matching sky palette; Teetotaler uses the existing
blue daytime sky. Dusk alone advances the full180-second cycle from local time.
No change to static site palettes, stars, cloud algorithm or new assets/dependencies.
17 focused ThemeState/header tests passed; build passed (initial474.93kB /
119.26kB estimated transfer, existing Rigby style warnings). Built Chrome1440/390
selected all9 options, retained sky canvas/palette and one active selection, with
no overflow. Production Chrome repeated all18 selections successfully with GA
blocked. Released0192129a2d3c6aed2dd917a6f75f6c125f319a17; Workers Build
ebb5e2cd-ba3c-42c8-b21a-39ed65a4145c succeeded. Worker7587eca5-577f-4a6a-96a3-e0b7f9648377
at100%; deployment219aa2fc-b0ea-4a9b-b725-bba0b9fbcec4,2026-10-29T18:25:20.606561Z.
Creative Town stays paused.

## SCRUM-147 Cookie Jar deferred-load recovery ? October 29

Owner screenshot on /case-studies/exl shows another retired deferred module404
followed by NG0750 when opening Cookie Jar. The root Cookie Preferences defer
had no @error handling, unlike route and Rigby greeting recovery. Added an eager
small fallback using the existing shared one-reload/2-minute guard. Reload carries
one-shot settings/first-visit intent; Cookie Jar reopens without changing stored
preferences or collected cookies. Offline/repeated failure offers a native modal
with manual reload, Close/Escape and accessible naming. No reload loop.

15 focused module-recovery/preferences tests passed; production build passed
(54 routes; initial474.81kB /119.20kB estimated transfer; existing Rigby style
warnings). Four built-browser cases:1440/390px ? one-time/persistent404, each with
exactly one automatic reload, saved jar/preferences intact; persistent fallback
axe0 and Escape close verified. The same four isolated production cases passed
with GA blocked. Released9e6e99a10f24f43dad7c854c49c2b5e0b5364c96 through
Workers Build05bbf3b9-65b4-4908-91a1-b6c714e80269 (success); Worker
1924497e-3fd5-4177-b4bc-930f05cb96b7 at100%, deployment
3ecdd2e2-783f-4f25-9df1-837feff3d7de at2026-10-29T18:16:55.068255Z.
Existing pre-fix tabs require a refresh to acquire the new recovery code.
Original Android long-idle acceptance remains open. Creative Town stays paused.

## SCRUM-77 approved living sky default ? October 29

Owner approved the swirling sky/stars and a complete 180-second Dusk-to-Dusk
cycle, starting from the visitor's local clock at page load. This is now the
default selection; all static themes remain selectable. Local entry uses night
18?06, sunrise 06?10, morning 10?13, noon 13?16, afternoon 16?18, then advances
through the short cycle. No geolocation or astronomical sunrise claim.

Shared theme tokens drive sky colors, star opacity and directional CSS shadows.
Small lazy procedural canvas, no new assets/dependencies; reduced motion freezes
cloud movement and uses atomic palette changes. Hidden/offscreen sky stops work.
Development-only /demo/dusk-to-dusk retains scrub/play/speed controls, default 1?;
production has no demo controls. Server rendering does not start browser timers.
Released 0a91673465c0babc619233e3a0a192322d41fe00 via main/Workers Builds
515bd183-7a04-4211-b474-014349942bc7 (success). Active Worker version
5f0a6d81-e302-4f69-b50b-570f8fa9875f at 100%, deployment
55f83bcd-2bfd-46f7-9196-642c2cd6e8fb, 2026-10-29T18:10:23.730767Z.
42 focused tests passed; build passed with 54 prerendered routes, initial
472.92kB / 118.51kB estimated transfer. Existing Rigby style warnings remain.
Production Chrome at local 02/07/12/17 verified expected entry phases across
1440/390px, no horizontal overflow, stable reduced-motion clouds and header
axe 0 violations each. GA requests blocked. Representative checks, no new full
site audit. The initial SSR build failure was corrected with a browser-platform
guard before release.
Creative Town remains paused; unrelated work is preserved.

## SCRUM-147 route and Rigby deferred-load recovery — October 29

Released bb1662573acb8ddc3ea5582753239d99c6bb85df through existing main/Workers
Buildsc8b7b943-fcb6-4298-8637-187786dfee5e, check123520274054 success. Active
Worker7f77b26f-c5d2-4260-b9e2-b300ebdd3bca at100%, deployment
14845012-41b9-426f-9312-4449fdb78281. Production Chrome1440/390 controlled one
missing module per case: route recovered to/About and greeting reopened after one
document reload, with jar intact. Four cases passed. This is deliberately induced
live failure verification, not a claim of real Android long-idle capture.

Actual owner's retained desktop /ux-product tab exposed repeated old hashed route
module404s; fresh production HTML referenced a newer main bundle. The separate
Rigby screenshot then showed a missing deferred greeting chunk andNG0750. These
are captured module-load failures, not an established idle expiration timer.
The original older Android incident remains independently unverified.

Focused correction: recognized lazy-route failures attempt one same-origin full
document navigation to the intended destination. Rigby's @defer now has an @error
fallback that attempts the same bounded recovery and resumes the requested greeting
after reload. A shared session guard permits at most one automatic recovery per
two minutes; offline/storage-blocked/persistent failures expose native manual
retry controls instead of looping. Unrelated application errors are not reloaded.
Cookie collection remains local and survives recovery. Normal navigation clears
the route failure notice. No dependencies, art, asset-retention store or worker
pipeline changes. Retained tabs without this new code need one manual refresh.

Verification:14 focused tests pass (recovery classification/guards, greeting,
cookie collection). Production build passed: initial468.04kB / transfer116.85kB;
existing Rigby stylesheet warnings remain. Two actual compiled versions, with
private old-version fixture markers restored before commit, exercised1440/390:
old route404→intended page, old greeting404→one greeting with hidden roamer,
persistent greeting404→bounded automatic retry plus native Enter retry, and jar
preservation. Six scenarios passed; fallback axe zero violations. No broad suite
pass or real Android long-idle verification claimed. Retained old-code tabs still
need one manual refresh to obtain this correction; no prior-asset archive added.
Creative Town paused; Bedlam, approved dances and October29 publication preserved.

## Brief handoff recovery / host wake support — October 29

One late payload10207 is now published through existing run40889817184, with exact
live section-text read-back. Today's local authoring alarm was delayed by host
standby. Owner requested a Windows wake-only task: daily08:57 Eastern,
WakeToRun=true,awake until10:05 (4080seconds), next run October30. Initial15-minute
manual run completed with result0; final68-minute duration/schedule read back.
A physical scheduled wake/on-time future Jira save is not yet verified.
Normal five-minute AC sleep was restored. Existing08:59 authoring alarm and10AM
publisher are unchanged; no second author/publisher/store. Operational evidence
is in SCRUM-57 comment10209 and local task XML, not public host-activity logs.

## SCRUM-148 production receipt — October 29

Owner-approved dances released through existing main/Workers Builds. Release
c380f8edf62a0689a7dbfdbb35fabe91884bb5aa (implementation4e70380), build
75de8401-c4c1-4067-b0ca-ec85e7393d93, GitHub check123349372000 success;
deployment2b23a999-6715-4598-9ca7-435bd792b9ff, Worker
7ec11436-03d8-4130-930a-ba4ed775b113 at100%, October29 08:47:49Z.
Live atlas is63,536bytes and exactly matches approved SHA256 in the provenance doc.

Live Chrome1440: home top-rock, About breakdance and EXL blue transformation
all dispatched on collection with one192px envelope, clean completion and no
duplicate replay. Chrome390:64px avatar and homepage dance128px envelope verified.
About/EXL mobile collection succeeded but dance skipped: read-only live whitespace
diagnostic found no128px safe slot. This is the explicit content-safety fallback,
not a lost collection. Greeting reopen hid the companion at both widths. Audition
controls absent even with preview query; jar restoration did not fake rewards.
Verification used isolated browser storage, blocked GA collection and no paid
evaluation. Real Android long-idle behavior remains unverified; SCRUM-147 stays open.
No Bedlam or Creative Town changes; Town remains paused. Local14 tests/build and
full13-audition checks remain applicable; no unrelated full-suite pass is claimed.

## SCRUM-148 cookie dances — October 29, local audition

Owner approved first implementation as "good enough" on October 29, Jira comment
10204; implementation commit 4e70380 on feature/rigby-cookie-dances
(base f54e107). All 13 flavors have distinct 4.2-second pose/movement sequences,
including breakdance floor support and Double Chocolate's blue cookie-beast
transformation. Successful collection IDs/flavors dispatch rewards; restoration,
duplicates, invalid IDs and restart cannot invent them. Newest collection replaces
the current routine, with no queue. Greeting/roamer/dance are mutually exclusive.
The entire 192px desktop / 128px mobile dance envelope must fit whitespace; skip
the visual reward if it cannot. Scroll/layout changes cancel for content safety.

Local preview http://127.0.0.1:4315/?rigbyAudition=1 (development mode only); enable
Rigby and use the 13 audition controls below his ordinary controls. Auditions never
write the jar. Desktop avatar remains 96px, mobile64px. Native Web Animations only;
no dependencies, audio or video. Shared lazy WebP atlas is 63,536 bytes. Full prompt,
asset SHA-256 and deterministic packing instructions: docs/rigby-cookie-dances.md.

Verification: 14 focused tests passed (cookie collection, choreography envelope,
placement, greeting). Local Chrome 1440/390 exercised all13 auditions, entire
viewport/text/control clearance, jar isolation, latest-wins, completion, real
collection dispatch, duplicates/restart, light/dark, reduced motion, pause, native
Enter-key auditions and
greeting reopen. Native hidden-tab clocks paused; desktop resumed, mobile cleanly
canceled on return with one roamer. Audition axe: zero violations at both widths.
Production build passed: initial 465.99 kB / estimated transfer 116.62 kB; existing
Rigby warning budgets remain (guide now 4.51kB, greeting4.89kB). Broad known baseline
failures were not pursued. No production verification or release is claimed.
Owner art/choreography audition accepted. Owner explicitly authorized production
release October 29. Existing main/Workers Builds pipeline is the release path;
production receipt and verification will follow. Local code/tests are unchanged.
Bedlam, SCRUM-141/147 and unrelated work preserved; Creative Town remains paused.

## Rigby desktop sizing — October 28, local preview

Owner requested a larger desktop avatar with mobile unchanged. Roaming Rigby and
his button now render at 96px from 64rem upward; smaller viewports retain 64px.
CSS owns the breakpoint and sprite scale; whitespace placement reads the rendered
button width so the larger resting footprint avoids content. Existing assets,
animation preferences and greeting remain unchanged. This is isolated on
feature/rigby-cookie-dances, based on the Bedlam restoration f54e107; not deployed.
Creative Town remains paused, and SCRUM-141/147 work is preserved.

Verification: two existing companion-space tests passed. Production build passed
(initial 465.78 kB / estimated transfer 116.20 kB); existing Rigby style warning
budgets remain, with guide CSS now 4.37 kB. Local Chrome checked 1440px: button and
sprite both 96px; 390px: both 64px, neither viewport horizontally overflows.
Preview superseded by the SCRUM-148 audition above.

## Approved Bedlam v1 production restoration — October 28

Owner explicitly approved deployment of the historical v1 toolbar preview after tuning. Restore original numerical/rendering rules with fixed immutable mask and no model-controlled mask/theme colors. Three fixed models reproduce approved seed 712: point-vortex, curl-noise, Physarum. Speed .74 (about 6.2x original .12), original layer opacity multiplied by 3. Light field spans navbar, strongest near logo and fading transparent by 66%; mobile adds vertical fade above expanded menu. Dark themes retain field inside exact canonical SVG. No added CSS spins, libraries or prototype controls. Runtime remains lazy, reduced-motion/offscreen/hidden-document pauses and static fallback retained. Latest source base 449e340 preserves today's publication and recent analytics/Rigby work.

Verification: npm run build passed, initial 465.78 kB / estimated transfer 116.16 kB; existing Rigby stylesheet warning budgets remain. Bedlam 11 and header 15 tests passed. App suite has the same 18 failures on changed and unchanged production baseline; whole suite also hits existing authored-studies.spec.ts evidence/items type errors. No full-suite pass claimed. Canonical SVG hash test passed; deterministic 1,200-frame test matches approved original v1 rasters/particle commands/layer styles at .74. Local actual-site desktop and 390px mobile navigation, dark mask clipping verified; header axe 0 violations / 16 passing rules. Release is authorized via main/Workers Builds; deployment receipt to follow.


## SCRUM-141 corrective production receipt — October 28

Code bdef63c8a4d9c1ce396f23dad07f0c9612730fdd deployed through existing main/Workers
Builds: e4905a62-f3be-421b-8dc7-7d7a7add66e7, check 122683073949 success,
Worker version 0d33005c-1510-4401-8840-a429310842d6. This corrects the bootstrap
page-location precedence found while verifying initial c113671 release below.
Final production Chrome 1440/390: exact initial/header/Back page-view counts,
accurate titles/paths, one carousel CTA with bounded slide/destination/placement.
Actual GA collection requests carry those values; no duplicate views observed.
One resumed operator verification per resume/contact/GitHub action confirms both
standard page_location and source_page are /about. Native actions prevented; no
email sent, profile opened, reading/download completion or paid evaluation claimed.
All operator activity is campaign operator / verification / scrum141; exclude from
visitor conclusions. Fixture lifecycle verification remained offline/intercepted.

GAreports: earlier ordinary reports contain existing high-value events; new Realtime
queries remain empty despite collection requests. New report receipt/filtering is
not established. Three required key events saved/read back; six custom dimensions
remain absent (API verified), with native account UI geometry failures preventing
registration/stream-setting read-back. Current live collection shows no duplicate
history views; do not claim the stream setting itself was changed or verified.
Viewing instructions and exact remaining dimension names are in the telemetry doc.

Search follow-through: refreshed Bing sitemap Success/52 discovered. Google's
existing Oct27 journal Index result still Discovered-currently-not-indexed; live
test says available. No repeat submission/request. Further representative input
checks blocked by native UI geometry; earlier Home/About indexed is prior evidence,
not a newly verified status. No registration/SEO audit repeated.
Private evidence/90-day boundaries and billing/live-success limits remain below.
Jira receives the full durable release report; story remains open. Creative Town
paused, SCRUM-147 idle navigation separate, unrelated work preserved. Notes only.



## SCRUM-141 release verification checkpoint — October 28

Initial release c1136711884184f368134a935dcb5b4bb9344dc0 passed main/Cloudflare:
build 962cf3d9-9bdd-4a21-96e5-d428b86de67d, check 122676947248,
Worker version 63599e13-1fc4-4e86-881f-460385904134. Live desktop/mobile
collection has exactly three page views for initial/header/Back and two for
Home/carousel destination; header vs carousel and slide context are distinct.
GA batches events; the first short transport assertion was retried with normal
batching time and passed. No paid evaluations or production input submissions.

Live high-value checks exposed config-scoped page_location=/ overriding later
global updates on action events. This follow-up moves bootstrap safe defaults to
global set before config, preserving sanitization while allowing route updates.
Four affected startup tests and build pass (476.68 kB / 119.72 kB estimated transfer,
52 prerenders, existing stylesheet warnings). Final action-path verification and
the follow-up release receipt will be recorded in SCRUM-141.

Bing refreshed: sitemap Success, 52 discovered. Google journal live-test result
still says URL available to Google; this is not indexed proof. Native browser
geometry errors prevent the requested additional inspection inputs/custom GA
dimensions/stream-settings receipt. GA custom-dimensions API confirms none saved.
Required key events were saved/read back earlier. Fresh GA Realtime returned no
rows despite collection requests: distinguish production transport from report
receipt; no claimed new report data, visitor outcomes or usefulness.



## SCRUM-141 lean attribution pass — October 28

Preserved current work and Creative Town pause. Existing GA acquisition/high-value
events retained; bounded public route-link context and completed-navigation page
views now reuse PublicAnalytics. Registry covers all public articles/journal dates;
queries/fragments/private IDs are excluded, external campaign slugs retained.
Header/carousel/in-page/Rigby context is separate from acquisition; history means
Back/Forward popstate combined. No dependencies, new framework or depth tracking.
About profile hooks added; private evaluator/retention transport unchanged.

Prior 19 focused analytics/evaluator tests and four startup tests passed; after
the return-from-nonpublic-route correction, the affected 15 analytics tests pass.
Prior intercepted desktop/mobile route/CTA/high-value/lifecycle checks pass with
zero paid requests. Final build and production release receipt belong in SCRUM-141.
GA saved/read-back: resume_download, contact_click, evaluation_completed key events.
Native account UI geometry failures leave custom dimensions/stream settings and
fresh Search Console/Bing follow-up unverified; do not recreate registrations.
Instructions and required six event dimensions: docs/thingamajob-telemetry.md.
Private production SELECTs wrote zero rows: only the prior operator fixture, fixed
7,776,000-second retention, no genuine success/provider usage; cleanup cron and R2
prefix-only 90-day expiry verified. No billing attribution or marketing published.
Story remains open; SCRUM-147 routing remains separate and open.



## SCRUM-139 production receipt — October 27

Code release ad438351d65f7817b455c6a8c990e29139dfdddd passed existing main/Workers
Builds pipeline: f56ffcd8-9e2e-4168-831f-608c814d7c9d, check 122542718867 success,
Worker version c05b8364-03cb-4b3e-b764-3e43be8ca70a. Production fetch checks pass
all 52 sitemap URLs and 149 journal strings across 26 entries. Normalized Work
301 and trailing-slash 307 retained; unknown/unwritten dates return genuine 404.
Internal shell and evaluator remain noindex. Live Chrome 1440/390 checks match
the local results below; no tested axe violations, missing alt, overflow or errors.

Found plain HTTP returned 200. Deployed native Cloudflare Single Redirect named
SCRUM-139 Canonical HTTPS for djamespoer.com: http://djamespoer.com/* ->
https://djamespoer.com/${1}, status 301. Live root/about/journal/encoded-query
checks pass, preserving paths/query. Zone routing configuration, no DNS/ownership
changes or extra Worker request overhead. Existing security settings untouched.

Google: Home/About indexed; Oct27 journal Discovered-currently-not-indexed, live
test URL available to Google, one indexing request accepted into priority queue.
Bing: Home indexed, sitemap Processing. Bing cached description-length/missing-alt
warnings are not current missing-alt evidence: current Home DOM has no img without
alt; long truthful description retained. Six exact-name/domain/specialty queries
recorded through available search tool; no target page returned in that limited
result set. This does not override account indexing receipts or establish rank.
GitHub public profile name/bio are blank; sameAs URL is consistent. Live resume
matches repository SHA256 f7a88e9bf5c3850a8a7d78586a60b21584a497430817eb85bf35a3627dd9f463
(116046 bytes); separate unshipped resume optimization is not part of this change.

Single mobile Lighthouse 13.5 runs: Home performance82/accessibility100/SEO100,
LCP3.2s/TBT280ms/CLS0; journal performance90/accessibility100/SEO100,
LCP2.8s/TBT180ms/CLS0. No comparable before run/field CWV or ranking gain claimed.
Full suite compilation limitation below remains open, as do indexing/measurement
follow-up and SCRUM-147 routing. No Done transition. Creative Town remains paused.
Evidence in chat workspace work/scrum-139 and outputs/scrum-139; Jira receives
the complete durable audit/production receipt. This follow-up changes notes only.



## SCRUM-139 SEO audit/corrections — October 27

Work order 10195 executed against main 5cbb6ef and live production. Existing
52-route sitemap, unique titles/descriptions, absolute canonicals, semantic H1/main,
public identity/profile relationships and small JSON-LD graphs were retained.
robots.txt, private/test exclusions, Work redirect and genuine HTTP 404s checked.
Sitemap/new journal routes already regenerate during prebuild; no fake lastmod.

Corrected journal prerendering: every dated brief previously returned only Loading
the journal in raw HTML. Server-only public JSON now supplies the existing Angular
view. TransferState carries dates and only the selected brief; browser loading and
archive navigation remain. No full archive in client JS, dependencies or copy edits.
Internal CSR shell meta robots now agrees with its existing noindex HTTP header.

Build passes, 52 prerenders, 473.67 kB initial / 118.29 kB estimated transfer;
existing Rigby stylesheet warnings remain. Static checks cover 52 unique metadata
sets, schema/canonicals, 26 journal entries and 149 published strings. Eight focused
Angular tests and six Node SEO/render tests pass. Full unit suite cannot compile
unchanged authored-studies.spec.ts (section evidence/items typing); not reported green.
Chrome 1440/390 home/about/work-exl/journal: zero tested axe WCAG A/AA violations,
horizontal overflow, missing img alt or page errors; archive route switching passes.

Google DOMAIN property/sitemap retained, Success with 52 discovered; homepage URL
is on Google/Page indexed. Bing existing sitemap Processing, zero errors/warnings;
homepage Indexed successfully. Account inspection and final production release
receipt continue in SCRUM-139. Search retrieval baseline is not a ranking claim.
No ownership/DNS changes or private verification contents read/published.
SCRUM-147 greeting fix was deployed as 5cbb6ef (receipt 10194); routing remains open.
Creative Town remains paused; no Town/source-art changes. Preserve existing handoff
history below (including pre-existing conflict markers); no unrelated cleanup.



## Greeting overlap investigation - October 27, local correction

Reproduced at 1440/390 without long idle: kiss-camera retained opacity 1 at its
2.8s endpoint while hello-jump became visible. Two greeting sprites overlapped;
roaming companion was hidden in captures. Reopening after brief ordinary tab
background/resume reproduced it; reduced motion showed one sprite. This is a
separate confirmed CSS defect, not evidence of SCRUM-147 routing's cause.
Local CSS hands off runner -> kiss -> jump, clears the kiss endpoint and hides
earlier sprites on play. Three existing greeting tests and production build pass
(existing stylesheet warnings remain); normal/reduced motion first/reopened
background-resumed desktop/mobile captures verify one sprite and hidden roamer.
Evidence in chat workspace work/scrum-147/greeting-overlap-{before,after}.json;
screenshots outputs/scrum-147/. No production source elsewhere changed; no commit,
push or deployment for this correction. Original phone/idle state not captured.

## Rigby shared roaming and cookie-facing - October 26

Removed the desktop reserved margin/lane. Both widths use the same 64px roaming
companion and measured clear resting spots near the cookie; CSS transitions may
cross content with pointer interaction disabled while moving. No safe whitespace
means hidden, never resting on ink. Facing derives from cookie geometry, with a
scent-link fallback and no scroll-direction override. Layout/scroll changes
invalidate placement; pointer scent checks reuse placement instead of rescanning
all text. Existing pause/reduced motion, greeting and progress remain.
13 focused tests pass (11 hunt/greeting/scent plus two whitespace tests; test DOM
visibility stub corrected). Build/50 prerenders pass; existing stylesheet budget
warnings remain. Chrome 1440/390, four down/up positions each: zero text overlap
at rest, no lane, correct cookie-facing, no horizontal overflow. No new assets,
dependencies or continuous JS animation loop. Release via main/Cloudflare;
production receipt belongs in SCRUM-125 after live verification.

## Rigby greeting polish ? October 26, local review

Updated greeting punctuation and primary paw-icon play / secondary bed-icon
Maybe later actions. Play enables Rigby, briefly celebrates and announces
Let's go find some cookies!, then closes. Maybe later/Skip/Escape disable
Rigby; stationary cookies replay the greeting without collecting or opting in.
Progress remains. Timer cleanup, focus return, static reduced-motion equivalents
and responsive wrapping/stacking retained. Inline decorative SVGs; no new assets,
dependencies or polling. Removed obsolete CSS rather than raise budgets.
10 focused tests and production build/budgets/50-route prerender pass; no size
warnings. Initial 473.32 kB vs 473.26 kB (~60 B raw increase); device performance
and browser visual/AT acceptance not claimed. No push/deploy. Separate existing
Creative hero label removal preserved.
## October 25 — single-row desktop header

Owner requested logo/navigation fit one line. Desktop header now stays nowrap, uses compact menu padding/gaps and a responsive identity width shared by the logo and its Bedlam paint field. Header switches to the existing menu disclosure at <=70rem before full navigation can overflow. Interior content's separate 64rem policy is unchanged. End dropdown anchors inside the right edge.

Production build/budgets and 20 focused Header/Bedlam tests pass. Chrome at 390/1024/1120/1121/1200/1280/1440/1920 verifies no horizontal overflow, single-row desktop alignment, working mobile disclosure, open Theme dropdown within viewport and scoped axe zero. Screenshot in this chat outputs/header-inline-desktop.png. Deployment not inferred from this note; verify release separately.


## October 25 — mobile resting gap and transient crossings

Owner review supersedes the previous strict mobile hiding policy: Rigby may cross written content and controls during jumps, but must not remain over them. Mobile now measures only the 64px dog, hides the temperature/jar stack (equivalent full controls remain in the guide/footer), and prioritizes the existing gap above Pardon the dust. Position changes use 700ms articulated hops. With no safe resting position he continues moving between temporary landing points; the moving overlay passes pointer input through. Pause/reduced motion stops animations and uses only clear resting positions. No page width is reserved.

Chrome verifies visible resting above the heading at 390px, visible resting at 320/600px, and continuous movement without hiding or intercepting taps under a forced fully occupied viewport. Screenshot: this chat outputs/rigby-mobile-resting.png. Build and focused test results recorded in the release verification. This corrects the previous disappearance on mobile rather than changing the editorial layout.


## October 25 — mobile whitespace, stationary wag and additional poses

Mobile <=600px keeps full page/footer width with Rigby enabled, hides decorative Explore badges and shows carousel controls as icons with accessible labels and >=44px targets. The companion measures rendered ink/media/controls and uses clear viewport space; hides when no safe position exists. Scroll, resize, route, opt-in and content resize refresh placement. Desktop lane remains unchanged.

Bored wag compensates for a measured 3px tail-down registration offset, clips the neighboring edge, disables repeat and uses a 2.2s cold-trail cycle (previously 3.2s). New transparent atlas adds sit, shake, beg, roll-over and crouch/takeoff/rise/apex/descent/landing. Trick controls are in the cookie-trail guide. Companion, greeting and rover celebrations use articulated frames. Artwork provenance: artwork/rigby-first-encounter/tricks-prompt.md.

Verification: production build/budgets pass; 41 focused carousel/Rigby/scent tests pass. Chrome 320/390/600/601/1440 responsive checks pass, controls scoped axe zero; trick/greeting and reduced-motion checks pass. 390px scroll checks found zero text overlaps and verified both clear-space visibility and dense-content hiding. Full npm test remains blocked by unchanged authored-studies.spec.ts evidence/items TS2339 errors. Release pending at time of this entry; do not infer deployment from this note.


## October 25 — greeting correction after owner review

Removed editorial coffee/Decaf jokes and SMOOCH lettering. Greeting keeps only the exact introduction and hunt button; physical enthusiasm is a repeating CSS bounce. The frontal sprite cell had five pixels of its neighbour at its left edge: clip the 6-native-pixel gutter and disable background repeat. Lick now selects only the two intended frames. Chrome confirms clean sprite, changing bounce transforms, reduced-motion animation none, no 390px overflow; production build/budgets and 49 prerenders pass. Screenshots in local chat outputs/rigby-greeting-corrected*.png. Local only.



## October 25 — sitewide Rigby, delayed Decaf greeting and expandable hunt (current local review)

Supersedes earlier ten-stop and pending-hunt notes below. Sixteen stops now cover every unique carousel destination plus Home/About. Saved progress survives expansion. Sitewide fixed companion walks on scroll, lies bored after stopping, and responds to graded cookie/link warmth. Reserved lane follows resizing without resting over text. Delayed first introduction includes camera lick/full black lens; reduced motion/skip/Escape and independent opt-in remain. WebP sprites are lossless and greeting/jar are deferred. Cookie policy includes the greeting-seen marker.

27 focused tests, build budgets and 49 prerenders pass. All sixteen destinations, saved jar, focus restore, 390/1000/1440 resizing and scoped axe zero verified. Lighthouse desktop 100 both cold and enabled; mobile 92 cold / 91 enabled, CLS 0. Mobile near-100 target remains unresolved; LCP is opening portfolio text. Full test-suite pre-existing failures remain described below. No commit, push or deploy. Evidence and art provenance: docs/evidence/rigby-follow/README.md and artwork/rigby-first-encounter/behaviors-prompt.md. Preview http://127.0.0.1:8849/.



## October 25 — expandable Cookie Jar hunt (local review)

Owner confirmed ten initial recruiter placement priorities, not a game cap. The single COOKIE_TRAIL manifest drives the total and clues: Home, About, Engineering, UX & Product, Accessibility, AI, Impact, portfolio work, EXL case study, TCC case study. Added normal-flow collectible buttons after introductory content; no idle text occlusion. Collection is idempotent and unknown IDs are rejected. Cookie Jar replaces the Footer's Cookie settings label, shows found art/unknown slots and the next clue, saves device-local collected IDs across visits, and clears only game progress on restart. Rigby points to the next uncollected stop through an explicit link and accessible anchor focus. Opt-in/out is independent of saved progress and favorite flavors; opt-out hides dog/collectibles/guide without emptying the jar. Guide pause is shared with the roaming dog, honors reduced motion, and pauses offscreen/hidden. Biscuit hover/focus accelerates wagging.

Built-in imagegen produced a 13-cookie transparent pixel sprite sheet: existing twelve varieties plus Rigby's bone biscuit. Runtime is public/assets/rigby/cookies.png, 4x4 cells (13 filled, 3 empty); master/prompt under artwork/rigby-first-encounter/. Ten variants are initially placed, the remaining artwork is available for expansion. Approved front sprite remains unchanged. The movement/side-profile implementation below still applies.

36 focused tests pass (hunt, Rigby, cookie preferences, About, case-study component, Footer). Production build/budgets and 49 prerenders pass, initial 481.11kB / estimated 119.01kB transfer. Chrome 1440/390 walks all ten stops to completion, confirms reload persistence, duplicate-click safety, reset-to-zero, saved opt-out and no errors/overflow; jar/trail scoped axe zero. Final mobile checks confirm opt-out preserves progress, opt-in restores it, choice buttons are initially visible, guide animates in view, pauses offscreen and has no animation under reduced motion. Earlier both-width checks prove -256px bounce and static modes.

Broader checks: full npm test blocked by unchanged authored-studies.spec.ts TS2339 evidence/items typing. Separate app.spec run: 18 failures involving missing observer mocks and existing metadata/artwork assertions (38 passed alongside five other files). These unrelated test files/production behaviors were not changed; do not claim the full suite passes. Local only, no push/deploy. Preview http://127.0.0.1:8849/#rigby-start; choose Play with Rigby, or reopen Cookie Jar in Footer. Evidence summary: docs/evidence/rigby-cookie-jar/README.md. Supersedes the earlier pending hunt note below.



## October 25 — Rigby side profiles, high bounce, optional companion (local review)

Supersedes session-only dismissal above. Added matching generated side-profile sniff/bounce sprites; approved encounter.png stays byte-unchanged and appears in the welcome prompt. Tail alternates continuously while active, faster on biscuit hover/focus. Three 700ms celebration bounces rise 256px (four 64px sprite heights). Owner permits transient flights across text; landing positions and walking paths still use checked whitespace. Pause returns lift to zero; reduced motion/forced colors stop clocks. Rigby is off until opt-in; Play with Rigby / Browse without Rigby in the flavor prompt and Home controls persist an on/off choice in local storage, with an honest in-memory fallback.

20 focused Rigby/cookie tests and production build/budgets/49 prerenders pass. Chrome at 1440/390 confirms -256px peak, pause/reduced baseline, persisted opt-out, no horizontal overflow or page errors; scoped Rigby axe zero. Full npm test is blocked by TS2339 in unchanged authored-studies.spec.ts (evidence/items union fields). No unrelated fixes made. Asset provenance in artwork/rigby-first-encounter/side-profiles-prompt.md.

Owner also requested a sitewide 0/X hidden-cookie hunt and Rigby assistance. NOT implemented yet: owner selected a different count/progress behavior from six saved biscuits; exact total and persistence/reset behavior are awaiting reply. Keep this separate from tracking consent: current flavor picker does not control analytics consent. Welcome styling/opt-in controls are prepared; do not claim collectibles exist yet. No push/deploy. Existing preview http://127.0.0.1:8849/#rigby-start now serves the rebuilt local assets.



## SCRUM-125 - Rigby living-presence loop (local review)

Supersedes the confined one-biscuit prototype below; approved pixels/masters in
82ea845a are unchanged. Home now supplies four existing semantic anchor regions,
not a reserved dog field. Measured text/control/form/image/table bounds protect
safe pockets and direct/gutter paths. Rigby scampers, notices, stops, accepts a
stationary biscuit, pogos three times, rests, relocates and accepts another.
Native 64px display fits whitespace; no layout space added for the dog. Stable
keyboard controls and focus-visible shortcut remain separate from his location.
Occasional TCC evidence link; feeding never navigates. Reduced/forced colors,
paused or offscreen feeding use repeatable static feedback. Forms/menus/dialogs
suppress relocation. Hidden/offscreen/pause freeze clocks; dismissal is session-
only. No engine, dependencies, rewards, sound, full trail, push or deployment.

22 focused tests and production build/budgets/49 routes pass. Built 1440px/390px
checks prove two repeat feed/scamper cycles, three distinct clear stops, fixed
biscuit target, keyboard focus/pause, form/menu suppression, dismissal and static
modes; scoped axe zero violations/errors/overflow. Detailed limits and visuals:
docs/evidence/rigby-roaming/README.md. Home chunk ~+1.97kB estimated transfer;
8,803-byte sprite unchanged. No broad performance/CLS claim. SCRUM-125 scope
updated; James reviews the living-presence result before any release.
Preview http://127.0.0.1:8849/#rigby-start (normal cookie dialog may need closing).
No pane opened. Older first-encounter and art provenance remain preserved below.

## SCRUM-123/124/125 - Pixel Rigby first encounter (local review)

Normal-flow Home encounter before Buildometer: decoded 3-pose, 64px/14-color
Rigby (8,803-byte lossless PNG, 2x display), stationary native biscuit button,
three 700ms vertical pogo bounces with alternating ear/tongue poses, then still.
Separate tracked TCC evidence link; feeding never navigates. Native dismiss,
session-only feed/dismiss memory, polite feedback and focus to surviving link.
Pause/offscreen/hidden freeze clocks; reduced motion excited still; forced-color
controls work without decorative image readiness. Private photos stay private.
No full trail, rewards, accounts, new dependencies, push or deployment.

19 focused tests pass; build/style budgets and 49-route prerender pass. Built
Chrome desktop/390px, keyboard, stationary target, bounded motion, pause/offscreen,
reduced/forced colors, session dismissal, asset failure and scoped axe pass.
Source master/prompt/provenance: artwork/rigby-first-encounter/. Evidence and
limitations: docs/evidence/rigby-first-encounter/README.md. Placement before
Buildometer keeps its existing hydration expansion below the biscuit.
Review preview http://127.0.0.1:8849/ (before Buildometer); no pane opened.
James reviews likeness/pogo/placement before release. Unrelated work preserved.
## Desktop navigation alignment — local review

Header tabs now align with the content container's right edge using automatic
start margin and zero end margin. Mobile menu unchanged. Build/budgets pass.
Chrome 1440px confirms 0px right gap; 390px retains collapsed menu. Neither
width overflows horizontally. No push/deploy.

## SCRUM-145 - stronger shared lure magic

Approved production follow-up to d233437: cyan/amber halo now pulses smoothly
.45 -> 1 over4.8s; two broad staggered metallic sweeps (5.9s/7.3s) use the
already decoded lure alpha, confined to its core. Geometry/hooks/line stay
stationary. Pond, Bass2s hold/5.5s swim-in, readiness/fallback, copy/layout,
native links/GA and pig correction remain. No new assets/dependencies/runtime.
Shared scene applies to carousel and article hero. Existing pause rule freezes
all light clocks; reduced motion retains the complete static image.

Build/style budgets/49-route prerender and50 focused tests pass. Desktop/390px
both-surface lifecycle, keyboard/native GA, fallback/reduced/forced colors and
scoped axe checks pass with zero violations/errors/overflow. Four downloads
remain303080B/116584B; CSS mask lookup is cached with zero extra transfer.
Matched10s whole-page render sample: desktop task994 ->1168ms, mobile1149 ->1147;
zero layout/steady Paint events and no rAF gaps>50ms. Not an Android GPU/memory
benchmark or claimed speed gain. Bass lazy chunk +1.65kB raw/~.35kB transfer;
initial bundle unchanged. Details: docs/evidence/scrum-145/lure-magic/README.md.
Release via existing main/Cloudflare pipeline, then verify both live surfaces
headlessly and record final commit/Worker/deployment receipt in SCRUM-145.
No preview pane opened. Existing cold-load versus nine-second dwell stays.

## SCRUM-143 / SCRUM-144 - Blognostisphere publication

Owner lifted SCRUM-143 comment 10155's publication hold. Archived that exact
completed manuscript and receipt; published "The Difference Between Good, and
Good Enough" through the existing lazy article pipeline, with all words and four
full citations preserved. Opening source sentence becomes the existing dek;
editorial draft wrapper/status remain archival. No rewrite or invented hero.
New route: /blognostisphere/the-difference-between-good-and-good-enough . Existing
registry supplies nav, related links, metadata/schema and sitemap. Editorial
dates October 24; older article dates stay. H2 "Blognostifications" directly
precedes the list; article titles use H3. Empty duplicate source footer omitted
only when citations are already in body.

Based on main 02f3fda. Fish slide/hero, corrected full-resolution pig assets,
themes, GA, original articles and dirty protected checkout untouched.
36 focused Angular tests + six discovery/render checks pass. Build/budgets and
49-route prerender pass; source prose matches compiled HTML exactly. Headless
desktop/390px keyboard, canonical/schema/robots/sitemap, overflow and scoped axe
checks pass (zero violations/errors); no preview pane opened. Read-back:
node scripts/articles/verify-publication.mjs [--live]. Release through existing
main -> Cloudflare Builds path; final production receipt in SCRUM-143/144.

## Complete pig base � asset-only correction

James requested production correction of the rectangular eye/mouth holes after
rolling back the soft-fallback/loading-gate experiments. prepare.mjs now copies
the existing full-resolution resting master as the base rather than punching
transparent holes. All 12 responsive base AVIF/WebP exports were regenerated;
expression exports are byte-unchanged. No Angular/template/style/loading,
priority, pause or timing change. Existing opaque expression patches cover the
resting face; a delayed/failed patch now leaves a complete pig underneath.

All 12 base decodes are fully opaque; neutral/wink/kiss composites visually
checked for holes/double features. 656 geometry checks and production
build/budgets/48-route prerender pass. Existing focused hero/carousel checks
run for release. No low-resolution fallback or readiness gate reintroduced.
Fish release 2c1197a remains intact. Deploy via normal main/Cloudflare path.

## SCRUM-145 — shared article hero and copy alignment, local only

Extended the current Bass swim-in revision: Article looks up its exact canonical
destination in the existing slide registry and mounts SlideHero when registered.
Bass is currently the only article match; other articles retain their headers.
The article has one unchanged title/H1, no slide headline or Explore self-link.
Article's ordinary H1 rule is scoped to its own header so it cannot override the
shared hero typography. No article prose/meta/schema changes.

Carousel uses start-aligned UI typography and the existing vertical copy/Explore
pattern, with an art-specific left copy zone. At 390px the existing compact
0.9rem heading convention fits all exact copy plus the standard 44px Explore.
Separate keyboard-revealed pause stays at the far corner. Hero copy uses the
existing registry metadata, with title fully within the left quarter. Artwork,
2s hold/5.5s swim-in, atomic loading, fallback, clocks and GA remain unchanged.

Build/budgets, 656 geometry checks and 48-route prerender pass. Focused tests
cover article H1/registry isolation and hero suppression; built desktop/390px
checks cover both surfaces, natural approach, pause/freeze/reset, native GA,
fallback, forced/reduced motion and scoped axe (zero). Final direct-refresh
preview confirms one prerendered H1, no self-link/overflow and reduced still.
See [current evidence](docs/evidence/scrum-145/article-hero/README.md).

Live carousel: http://127.0.0.1:8835/?preview=big-dumb-bass
Live article: http://127.0.0.1:8835/blognostisphere/like-a-big-dumb-bass
No push/deploy. Pig rollback still exactly matches origin/main 9fdc46d; no pig,
SlideHero implementation or shared slide-action changes. Static preview APIs
remain unavailable. Existing cold-load versus nine-second dwell limitation stays.

## SCRUM-145 — Bass approach revision, local review only

Rebased onto origin/main 9fdc46d, preserving both pig rollbacks exactly (no pig,
SlideHero or shared slide-action diff against main). Original fade checkpoint
2503567 and its evidence remain historical. No push/deploy.

Replaced only the Bass wrapper's opacity reveal with horizontal translation:
40% → 0 after a 2s hold, over 5.5s ease-in-out, once per visit. Opacity stays 1;
brightness .62 and final registered position stay. Lure does not translate.
No new art: supplied head's cropped right boundary stays outside the scene;
top/bottom crops stay at the scene boundary. Actual desktop/390px cold throttled
filmstrips show no exposed straight edge, bite/contact or retreat.

Build/budgets, 656 geometry checks, 48-route prerender and 44 focused tests pass.
Built browser checks pass at both widths: natural approach, keyboard pause,
offscreen/hidden freezing, revisit reset, responsive decoded replacement,
failure fish-free poster, reduced still, forced colors, native navigation,
one GA event per keyboard/pointer activation, zero scoped axe/browser errors.
Live preview and native WebP fallback confirmed:
http://127.0.0.1:8835/?preview=big-dumb-bass . APIs unavailable in static preview.

Selected bytes unchanged: desktop 303080 / mobile 116584 including poster.
No Bass images before first arrival. Existing cold readiness + 7.5s motion can
exceed nine-second autoplay dwell; unchanged, no deck preload/timing workaround.
See [approach evidence](docs/evidence/scrum-145/approach/README.md).

## Historical SCRUM-145 fade checkpoint — superseded locally

Added one deferred article slide from the approved supplied package. Exact HTML
headline and existing `/blognostisphere/like-a-big-dumb-bass` destination; original
Blognostisphere/other slides, opener/shuffle, icons and nine-second autoplay stay.
Three decoded registered plates reveal atomically above a fish-free poster.
Bass holds 2s, fades 5.5s, stays for the visit; CSS clocks freeze on user pause,
offscreen/hidden and survive responsive replacement. Reduced motion fetches
only the complete still. Standard Explore arrow/keyboard-revealed pause; trusted
keyboard/pointer each emit one existing GA event with slide=big-dumb-bass;
pause excluded. No new analytics stack, dependencies or SCRUM-144 work.

Final build/budgets/48-route prerender, 656 image geometry checks and 44 focused
tests pass. Desktop/390px natural reveal, failure/static fallback, revisit,
mid-fade/user/background pause, resize, native navigation, WebP, forced colors
and scoped axe (zero) pass. All 30 exports match supplied hashes; PNG masters
and original provenance retained under artwork/big-dumb-bass, not public.

Four selected AVIFs including poster: desktop 303080B / mobile 116584B. Cold
throttled readiness ~2.0s / 1.1s; warm ~0.18s. Opening LCP samples vary; no Bass
images before cold arrival and no speed-win claim. The ~2s cold desktop wait +
7.5s reveal can exceed the existing 9s dwell; timing/autoplay/preload unchanged.
See [measurements and final filmstrips](docs/evidence/scrum-145/README.md).

Working local preview: http://127.0.0.1:8835/?preview=big-dumb-bass . It exercises
the real carousel controls; no production preview route. Static APIs are marked
unavailable. No push/deploy; unrelated dirty checkout and pig experiments kept.

## Historical experiment — Direct TCC hero eager preparation (rolled back)

Current main reverted this experiment at 9ff9d91; the following notes describe
the preserved experiment, not current behavior. Its artifacts remain in Git
history and the isolated pig worktree. SCRUM-145 does not reintroduce it.

Follow-up to e406a5c1. `SlideHero` directly mounts the existing pig for TCC,
bypassing its extra deferred artwork boundary. Carousel branch remains deferred;
assets/priorities, atomic decode/reveal, complete fallback and motion are unchanged.
Extended the existing keyboard-only pause selector to preserve it outside the
slide-renderer wrapper. Build/budgets/48-route prerender and 35 focused tests pass.

Matched cold/150ms/1.638Mbps/CPU4x comparisons: final desktop readiness checks
3670→3325 / 3845→3731ms; LCP 3848→3520 / 4016→3912ms. Mobile readiness starts
~0.8s earlier, but preview LCP varies and is not detail readiness. Final frames
show no partial faces/holes; keyboard pause, reduced/forced colors and scoped
axe pass at both widths. Cold Home still requests no pig art/code before Next,
then the same five selected image assets/bytes.

Remaining Angular bootstrap/initial-render delay is material; no broader fix
attempted. Bundle tradeoff: static import in shared SlideHero also makes its
other route consumers load the ~14.17kB pig chunk; deferred carousel gains a
204B re-export entry on arrival. Retained for local review, not production.
See [comparison and filmstrips](docs/evidence/pig-eager-hero/README.md).
No push/deploy; atlas and unrelated workspace work remain isolated.

## Historical experiment — Pig loading (rolled back)

Current main reverted this experiment at 9fdc46d. These notes remain historical;
the implementation and linked artifacts are not carried forward by SCRUM-145.

No push/deploy. Branch `fix/pig-seamless-loading`, based on `2842cd73`.
Atlas `f23d1cea` remains isolated and is not promoted. Original separate assets,
source masters, animation timings, native link and tracking stay intact.
Complete inline previews from approved pig pixels cover preparation/failure;
all five actual rendered images decode before an atomic grouped reveal.
Responsive replacement keeps the old complete batch; failure freezes it.

Actual desktop/390px filmstrips reproduce baseline isolated patches/rectangular
holes and show a complete fallback/detail in the fix. Build/budgets, 48-route
prerender and 34 focused tests pass. Browser checks pass for two wink/kiss cycles,
keyboard pause, real hidden-tab/offscreen reset, reduced-motion kiss (also with
failed images), forced colors, native click/tap and scoped axe (zero).

Tradeoff: fallback is visibly softer (384x128). Five image requests/bytes are
unchanged, but Home HTML adds 3791 gzip B and the lazy pig chunk adds 4251 gzip B.
96 repeated cold/warm comparisons: cold throttled Home detail readiness median
549→621ms desktop / 499→601ms mobile; direct TCC hero 1611→3809ms / 1031→3829ms.
Desktop throttled hero LCP also regresses 980→3828ms. Opening Home LCP is mixed,
not a proven speed win. Review these limitations before promotion; no whole-deck
preload workaround. Original dirty checkout and unrelated local work untouched.
See [full evidence and visual review](docs/evidence/pig-loading/README.md).

## Explore and Blognostisphere icons

Shared slide Explore labels now include one decorative right-arrow mask in the
existing global slide-actions stylesheet (no added image request or slide
controllers). Blognostisphere's navigation icon is Lucide Newspaper; Case Studies
keeps BookOpen. Labels, native full-surface links, tracking and keyboard-revealed
pause behavior are unchanged. Build/style budgets and 42 existing header/carousel
tests pass. Chrome checks cover all 15 slides at 1440/390px, arrow alignment,
distinct navigation SVGs, forced-colors icon treatment, keyboard pause/reveal,
native click/tap navigation and zero scoped axe violations/application errors.
This branch excludes the separate SCRUM-142 resume review checkpoint.

## Shared slide Explore and keyboard-revealed artwork pause

Every carousel scene now has one native full-surface destination link and the
same theme-token Explore treatment, including Creative Town's existing mural.
Artwork pause buttons remain in keyboard/AT order and reveal on keyboard focus;
they are separate from links and retain their handlers. Rotation controls stay
visible. Destinations/fragments/tracking, hero suppression, artwork, pig timing,
motion preferences and carousel order/autoplay are preserved. Shared CSS is
emitted once in src/styles/components/_slide-actions.scss, with no click-routing
controller. Thirty focused carousel/hero tests and production/style budgets pass.
Built browser checks cover all 15 slides at desktop/390px: native surface targets,
consistent Explore, keyboard pause/reveal, click/tap navigation and scoped axe
(zero), without overflow/application errors. See docs/portfolio-slides.md.

## October 23 — two pig expressions per carousel dwell

TCC pig artwork now repeats its existing wink/kiss sequence every four seconds,
finishing the two kisses at 3.4 and 7.4 seconds within the nine-second slide.
Only scoped CSS timing changes; registered assets, carousel interval/order,
eligibility/reset, pause/resume, reduced-motion and forced-colors rules remain.
Build/budgets and 27 carousel tests pass. Real 1440/390px autoplay checks observe
two wink/kiss sequences per nine-second dwell, no doubled features/overflow/errors,
keyboard pause/resume, static reduced motion, forced colors and zero scoped axe.

## October 23 — SCRUM-141 public evaluation funnel

Approved 90-day retention for new public JD/results/telemetry only. Portable
evaluator now shares an attempt key across intake/evaluation, discloses retention,
and emits safe submitted/completed/failed/result-view events. Existing analytics
adds completed case-study/evidence navigation and private short-lived follow-up
correlation for résumé/contact/profile actions; no submitted content or correlation
IDs go to GA. Optional analytics cannot block input/navigation. Existing evaluator
classification, canonical-only data and provider usage limits remain unchanged.
Matching D1/R2/backend work ships from the isolated evaluator branch; never merge
that whole branch into public main. See docs/thingamajob-telemetry.md and SCRUM-141
for storage/expiry, limitations, verification and separate release receipts.

## October 23 - SCRUM-26 accessible not-found page

Unknown Angular URLs retain their address and load a small lazy NotFound view,
within the existing shared shell/2-8-2 rail. One H1 receives focus; native Home
and Engineering links use shared focus/theme styles. Existing metadata strategy
sets the error title/description, noindex and removes the preceding public graph.
Cloudflare's native 404-page asset mode now returns HTTP 404 using a postbuild
404.html derived from Angular's CSR shell, rather than hydrating Home. Initial
error metadata and a no-JavaScript Home recovery link are included; public static
documents, Work alias and dynamic journal CSR behavior remain intact. No Worker
logic, analytics, motion or other feature change. Nineteen routing/metadata tests,
two render-helper tests and production build/budgets pass (459.82 kB initial).
Focused local Chrome 1440/390: status, heading focus, keyboard Home/back/refresh,
one main/H1, no overflow/errors, zero scoped axe, reduced/forced and no-JS pass.
The sandbox compiler access failure was environmental; rerun with access passed.
Vitest emitted a fork-termination warning after all tests passed with exit 0;
Node emits a nonfatal module-type warning for shared TS metadata in postbuild.
Evidence: tmp/evidence/scrum-26/ and tmp/scrum-26-*.log. Production receipt pending.

## October 23 - authorized read-only Jira credential preflight

Added manual-only jira-reader-preflight.yml (contents: read), with no publication
or schedule. Shared the existing publisher's auth/request and paginated SCRUM-57
comment reader; preflight additionally GETs /myself to prove authenticated identity.
Only result/presence metadata is logged; credential-bearing network errors are
sanitized. No daily payload required and no content/Jira writes. Publication and
its same-day behavior are unchanged. All 13 focused reader/publication checks pass.
Live Actions preflight NOT run yet: GitHub connector has no dispatch capability,
CUA has no browser, and Computer Use failed to start its Node runtime. Run the
manual Jira reader preflight once on main; do not substitute a publication retry.

## October 23 - SCRUM-57 Jira-authored 9 AM -> 10 AM handoff

Implemented comment 10136 and retained Oct 19 editorial ownership (comment 10091).
The existing publisher's generate() now reads one current-day ChatGPT-authored
SCRUM-57 JSON comment payload into the existing sections/provenance shape; no
narrative generation or digest fallback. Exact first heading/payload contract:
scripts/scrum-brief/README.md. Author at 9 AM Eastern; existing Worker/Actions
publication at 10 AM. No new scheduler, report store, publisher or deployment path.
Same-day freeze/upsert, prior PROD checks, atomic writes, build/content-only commit,
Cloudflare read-back and manual recovery are retained. Today's published history
is not rewritten. Missing/ambiguous/incomplete/provider input fails before writes.
12 focused Node integration/history checks and production build/budgets pass.
Live Actions Jira read is NOT verified: JIRA_EMAIL/JIRA_API_TOKEN repository secret
presence/access remains unknown (owner confirmed unknown). No credential values
were read or changed; no signed-in browser surface was available. Confirm/configure
those two Actions secrets and tomorrow's one authored payload before claiming
end-to-end readiness. No mistaken earlier 9->10 code found to revert. Saved local
queue at 88543bb remains separate on work/local-queue-20261023; no queue work included.

## October 23 ? Surgical homepage LCP discovery correction

Owner chose the prerendered Conservatory opener over request-time random selection.
Runtime shuffling now preserves that opener and randomizes only the remaining deck;
destination hero variant selection is unchanged. Home explicitly prioritizes only
its first slide. Each djp.c scene passes priority to its background (the reported
LCP image), rather than foreground; other carousel images remain lazy/noncritical.
Postbuild derives AVIF image preloads from the actual opening picture's source sets
and sizes. Mobile/desktop media are exclusive. Hints follow viewport metadata;
placing them before it was caught locally fetching an unwanted desktop image on
mobile, and corrected before release. No separate WebP preload/double-format fetch.
Build/budgets, 27 carousel tests and existing postbuild tests pass. Fresh Chrome
checks at 1440px/390px show one parser-initiated high-priority matching background
request and no overflow/hydration/browser errors. Evidence: tmp/evidence/lcp-priority/.
Production three-run Lighthouse reports/trace/logs are collected there after release;
use summary.json for scoring, discovery, observed LCP subparts and long-task
attribution. Do not infer first-party causation from an Unattributable long task.
No GA, asset compression, magic, layout or bundle-splitting changes in this pass.

## October 23 ? Content rail and Home landmark/order cleanup

Home source/mobile order is Pardon the dust, the existing named Thingamajob Aside,
then daily brief. The single home container owns desktop 1:2 placement; three old
wrappers and the now-unused editorial-pair rules were removed. The Aside still
owns the complementary landmark; the widget has no new landmark responsibility.
Interior case-study cards no longer split headings/body into skinny columns, and
obsolete prose width caps were removed from case studies, About and proof pages.
Thingamajob's page workspace and case-study content now flow into the shared 8-column
rail without the old product-columns wrapper or nested introduction rail. Widget
internals, metrics, heroes and the outer 2/8/2 policy are unchanged.
Build/budgets and 7 case-study tests pass. Chrome at 1440px and 390px checks Home
order/landmark and six affected interior routes, with no overflow/browser errors;
scoped Home axe has zero violations. Evidence: tmp/evidence/content-flow/.

## October 23 ? Remove unrequested djp.c mouse parallax

Removed pointermove/pointerleave bindings, depth signals and pointer-driven layer
translations from conservatory, sunset and moonlight. Artwork registration and
intrinsic scaling stay fixed; existing timed scene magic and its pause/visibility/
reduced-motion lifecycle are unchanged. These shared components cover carousel
and destination heroes. Build/budgets and 27 carousel tests pass. Focused Chrome
checks at 1440px and 390px confirm stable background/foreground transforms through
mouse movement, timed animations, pause/resume, reduced motion and no overflow or
browser errors. Evidence: tmp/evidence/djp-no-parallax/. Overnight work remains
parked separately.

## October 23 — Android hamburger activation hotfix

Header previously closed disclosures on focusout with null relatedTarget. A trusted
touch press that blurs the trigger can therefore hide its link before click and
cancel routing. Reproduced this on the previous live build by introducing that
focus transition during a real emulated touch press. Normal emulated taps already
worked; the owner's physical Android handset remains the final acceptance check.
Only close for a known focus destination outside navigation; an outside-document
pointer listener preserves dismissal without cancelling an inside link press.
Native anchors/RouterLink, theme selection, Escape and navigation-end close remain.
15 focused Header tests, production build/budgets and all 21 nav routes under the
null-focus touch sequence pass. Desktop keyboard, theme, focus, overflow and scoped
Header axe pass. Evidence: tmp/evidence/android-nav/. Today's concurrent automated
brief commit 94f6000 is preserved. Overnight branch work/overnight-local-20261023 and
its named route-test stash remain paused and separate; no overnight work promoted.

## October 23 — interior 2 / 8 / 2 rail

Interior Page now supplies named editorial tracks: 2/8/2 at the existing 64rem
breakpoint, full content width below it. Home is unchanged, confirmed against its
production geometry at desktop/390px. Cards/sections retain styles and hierarchy;
heroes, Buildometer dashboard and Thingamajob workspace remain explicit breakouts.
Buildometer, Thingamajob introduction and Cookie Policy now use the same primitive.
SlideHero keys the entire selected scene to destroy old deferred variants; djp.c
retains one registry-selected random hero. Build/budgets, 10 focused hero/case-study
tests and 50 built-browser route/viewport checks pass. Scoped axe and responsive,
keyboard/reduced/forced checks pass. Ten existing stale route-test assertions fail
(not rewritten); details and routes without heroes: docs/interior-layout.md.

## October 23 — nine-second homepage autoplay

Carousel default is now 9,000 ms; Home uses that shared default instead of its old
5,000 ms override. Visible rotation status derives from the interval and says
9 seconds. Shuffle/order, controls, reduced motion, and the separate five-second
mobile startup hold are unchanged. Production build/budgets and all 27 carousel
tests pass, including the 8,999/9,000 ms boundary and existing interaction checks.
Built-browser desktop/390px checks measured 9.002/9.004-second autoplay intervals;
manual navigation pauses, Play resumes, reduced motion disables autoplay, and
there were no overflow or browser errors. Evidence: tmp/carousel-nine-local.json.

## October 23 — registered canvases and composed destination heroes

Audited all 15 current slides (brief predates the approved piglet). Eight of the
original 14 plus piglet needed correction. New registered-slides assets retain
2172×724 source coordinates and exact common 3:1 responsive canvases, including
empty alpha. Corrected clipped Buildometer/IPS camera crops and nonuniform mobile
world sizing. Retired tight assets remain historical; live references are guarded.
scripts/slide-assets/ owns recipes/generation/header-only validation, run in prebuild
(626 images, no CI codec dependency). Existing art components keep their behavior.
SlideHero now owns the real page H1 in registry heroCopy zones, with a 1086px
native-2× cap. Native perspective/Thingamajob H1 composition stays intact. Fixed
actual double-height hydration: random djp selection waits for the initial real
deferred view's ready signal, then runs once. No shuffle/DOM-order redesign.
All 15 cards/13 destinations and all djp variants checked desktop/390px; build,
37 focused tests, scoped axe, reduced/forced and keyboard pass. Lighthouse known
route: Best Practices 92→100 and both image audits pass. Sources, byte increases,
targets, root causes and evidence are documented in docs/slide-geometry.md.
200% text: hero reflows; existing Bedlam header alone still causes 416px document
width at 390px, reproduced on old PROD and left outside this repair.

## October 22 — TCC photorealistic piglet slide

Added one explicitly authorized TCC UX-philosophy slide, tcc-ux-pig, through the
existing shared registry/renderer. Exact HTML: Like the status quo? Then pucker
up. Explore → /case-studies/tcc. Earlier rejected TCC/D&R art remains excluded.
Photorealistic 3:1 master, same 3:1 geometry on mobile; existing shared slot is
unchanged. Static head/background plus registered open/wink eye and rest/kiss
mouth patches, with holes beneath replacement features. CSS wink then kiss,
11.4 s cycle including 8 s rest; no new dependency or JS animation loop.
Active/visible/loaded gating resets on inactivity/offscreen/hidden document;
manual pause freezes/resumes. Reduced motion is a static puckered kiss, forced
colors retains copy/link. Registry also reuses this artwork on the TCC hero.
Build/budgets and 34 focused carousel/case-study tests pass; desktop/390px complete
sequence, keyboard, suspension, reduced/forced, zero scoped axe violations and
no console/hydration errors. Actual AVIF selection 46,789 / 13,299 bytes.
Sources/prompts/registration/verification: artwork/tcc-pig-slide/README.md.

## October 22 — shared slide heroes and runtime deck

content/portfolio-slides.ts now owns 14 stable slide IDs, labels, destinations,
visual kinds and the three family=djp variants (conservatory/sunset/moonlight).
Home chooses one djp opener and Fisher–Yates shuffles every other card once in
afterNextRender. Carousel plays that logical ID order over stationary projected
DOM; active state, announcements and indicators follow the logical order. This
avoids moving incremental-hydration boundaries and never reshuffles on controls,
resize, theme or motion preference changes. Static HTML uses the conservatory
fallback; runtime finalizes after hydration. This intentionally supersedes the
former fixed Engineering opener. Inactive perspectives no longer request high
priority merely because their kind is Engineering.

SlideVisual reuses the actual components, with project visuals individually lazy
and hydrated on activation. SlideHero resolves destination variants from the same
registry and holds its single runtime choice. Added missing EXL/IPS case-study,
Buildometer, Blognostisphere and /work/djamespoer heroes. Existing perspective,
Creative and Thingamajob heroes remain. New heroes retain external page H1/content
and motion controls, without duplicate artwork titles/taglines/self-CTAs.
Build/budgets and 34 focused carousel/case-study tests passed. Desktop/390px:
12 reload samples, full deck traversal/controls, all 12 destinations, all three
djp destination variants, stable state, scoped axe and no browser/asset/hydration
errors. Actual theme selection and hero accessibility-mode checks also passed.
Details: docs/portfolio-slides.md; ignored tmp/evidence/slide-heroes-*.json.

## October 22 — Blognostisphere carousel gateway

Added the approved magic-v2 scene as slide 14, Explore → /blognostisphere, with
semantic title and no invented tagline. Original focal pixels, registered
foreground/opening masks, deep sky and nine additional image/effect plates;
archival PNGs remain outside public assets. CSS-only independent cloud depths,
arch wisps, staggered stars, glass/spectral light, amber circulation, cyan flow,
brass and wet-stone response. No carousel architecture or existing-slide changes;
TCC/D&R remain excluded. Angular keyframe declarations/references stay together.
Motion suspends for inactive/offscreen/hidden-document/manual pause, reduced
motion is static (including pseudo-elements), forced colors retains title/link.
AVIF selection: 120,774 desktop / 44,053 mobile bytes; capped WebP fallbacks.
Build/budgets and 23 existing carousel tests pass. Focused desktop/390px browser,
scoped axe, suspension, moving-extreme and local performance evidence retained
under ignored tmp/evidence/. Source/process/bytes: artwork/blognostisphere-slide/.

## October 22 — Blognostisphere article 3

Published owner-supplied Like a Big Dumb Bass through the same lazy Article
presentation. Exact approved source and hash receipt live in docs/articles/.
All body wording is preserved; the attention-technique list uses semantic list
markup. Added primary research links, registry metadata, canonical/BlogPosting
and sitemap membership. Existing index and shared-style dropdown include it
automatically. No carousel/artwork, career-data or other component changes.

## October 22 — Blognostisphere articles 1 and 2

Navigation correction: Blognostisphere is a normal shared disclosure/button with
the existing icon/chevron styling, All articles index link and each published
article title beneath it. Menu entries come from the article registry, including
future approved additions. Existing Escape/focus/mobile-close handlers apply.

Owner authorized the smallest article system after confirming none existed on
main. Blognostisphere primary-nav link, index and two lazy article routes share
one reading presentation/model. Article 1 recovered exactly from SCRUM-128 comment
10115; Article 2 supplied in full by owner. Approved Markdown and source hashes
in docs/articles/. No prose reconstruction or generic AI rewrite. By Blognosticator*
and the standing emotional-support-donkey disclaimer preserve the pen name; schema
author remains D. James Poer. Inspiration-driven; older weekly canon superseded.
Existing metadata/prerender/sitemap registry extended with small summaries and
explicit publication dates; full bodies remain lazy. No CMS, new dependencies,
scheduler, article hero art or unrelated homepage changes. Verification/release
evidence: docs/articles/README.md and ignored tmp/evidence/ live receipts.

## October 22 — deployment-grid desktop page size

Deployment History now defaults to ten rows on desktop. Existing MobileDelivery
keeps mobile at five after hydration; user selection of five/ten is unchanged.
Data, lazy viewport fetch, sorting and shared Smart Grid behavior are unchanged.
Rendered verification exposed the native selector choosing its first option even
with ten rows displayed. Explicit option selected binding keeps it in sync with
the existing controlled pagination state, including initial non-first defaults.

## October 22 — SCRUM-139 homepage placement correction

Moved the unchanged visible professional-identity paragraph and descriptive links
inside the existing Pardon the dust feature, immediately after its H2. Removed
the orphan grid row between carousel and established homepage composition. No
CSS, section ordering, carousel, metadata or other component changes. Identity
remains ordinary visible HTML in the prerendered document. Focused desktop/390px,
links, heading/main, overflow, console and scoped axe checks accompany release.
Follow-up: matched the existing decorative construction tape immediately before
the You're standing paragraph, with the same tokens and forced-colors fallback.

## October 22 — SCRUM-139 discoverability foundation

Existing 21 fixed public routes and 21 actual journal dates now have supported
static prerendered documents, differentiated metadata/canonicals and a compact
Person/WebSite/page JSON-LD graph. Shared public-page registry drives metadata,
prerendering and a generated sitemap; no fake lastmod. Obsolete CSR rewrites are
removed, supported Cloudflare slash handling added, SPA fallback retained.
Test/private surfaces remain noindex; unwritten journal dates are not indexable.
Visible Home professional introduction and About identity/profile references are
source-backed; concise carousel CTAs, artwork and all private sources untouched.
Axe found duplicate case-study related-navigation names; now distinct.
Build/budgets and focused regression/browser/schema checks passed. Full scope,
acceptance ledger, search/performance baseline and Coach account instructions:
docs/discoverability/SCRUM-139-evidence.md. Final live receipt follows release in
this worktree's ignored tmp/evidence/; no indexing/ranking improvement claimed.
Story MUST remain open: Google/Bing property verification, sitemap submission and
account URL inspection need signed-in access. Existing setup status is unknown;
missing proof tags/files does not prove no account exists. No credential rotation
is indicated. Atlassian calls timed out; reconcile locally retained evidence when
access returns. No article platform, new runtime dependency or notification spam.
## October 22 — djamespoer.com portfolio-proof gateway

One new eleventh slide follows IPS; rejected TCC/D&R remain absent. PortfolioSlide
uses real HTML djamespoer.com / The portfolio is the proof. / Explore and existing
/work/djamespoer. Actual public homepage capture (source PROD a832f78) is the front
product plane; one cheap echo of that same capture plus native component/evidence
layers underneath. CSS opens the front, resolves the structure and sweeps theme
light through the evidence layer. No machine metaphor, image-generation call,
new library/engine, dashboard/API/provider mount or private source use.
Layered responsive AVIF/WebP, separate mobile crop, lazy images; ~21.7KB desktop
/21.5KB mobile selected bodies. Capture/hash/crops/encoder lineage in
artwork/djamespoer-slide/; optimizer scripts/portfolio-slide/. All meaningful copy
semantic; decorative labels are schematic evidence areas, not live audit scores.
Existing hydration/visibility/independent pause pattern, reduced-motion open
static view and forced-colors identity retained. Desktop/390px real composite,
light/dark, keyboard/pause, reduced motion (including light pseudo-element),
forced colors, scoped axe zero passed; no overflow, height change, broken assets,
console errors or new artwork before selection. Engineering still one image.
Build/budgets clean (443.66KB initial); Carousel tests23/23 once. Real inspection
fixed fold clipping, mobile text contrast, glyph encoding and pseudo-element
pause; redundant decorative CSS removed rather than changing budgets.
User explicitly authorizes direct PROD release if healthy. Home wiring only
extends the ten-slide lineup; existing carousel/case studies/backend unaffected.

## October 22 — TCC and D&R carousel slides rejected

Coach rejected the two gateway slides from ba241c6. Removed only their Home
imports/component registrations and carousel templates, restoring the previous
ten-slide lineup. Do not reinstate them without new direction. Components,
original artwork, responsive assets, prompts, lineage, optimizers and earlier
commits remain intact as rejected-iteration evidence. Existing TCC/D&R case-study
routes and all other slides are unchanged. Removal is a new commit, not a history
rewrite. Production build/budgets passed; verify the ten-slide lineup and no
TCC/D&R slide/asset requests on live desktop/390px after release.

## October 21 sequential TCC/D&R gateway batch

SCRUM-135 TCC implemented first; checkpoint before starting SCRUM-137.
Human-factors lab: two real users/prototypes, researchers observing, hybrid
incorporates useful controls from both. CSS sequence observe → record → fit both
modules; reduced-motion final state preserves the story. Real HTML and existing
/case-studies/tcc. Layered AVIF/WebP, registered mobile crop, theme reflections,
independent artwork pause and hydration-safe first-use enhancement. Source/prompt/
hash/optimizer: artwork/tcc/ and scripts/tcc-slide/. No prior slide/backend/data
changes. Per explicit direction: no build/test/deploy after TCC; next implement
D&R, then ONE shared build/focused verification and combined PROD release.

October22 continuation: SCRUM-137 D&R implemented second; new twelfth slide after
TCC eleventh. Human rule control → sorter reconfiguration → records flowing →
backlog collapse/output/drums advance. Existing /case-studies/dr and exact HTML
time-result hook; no changes to case studies/legacy facts, prior slides, carousel
architecture, backend, data or below-carousel content. Separate self-contained
components, existing first-use/visibility/pause/reduced-motion/forced-colors pattern.
One shared Carousel run23/23. Combined assembled desktop/390px checks: visible
Magic, stable height, keyboard pause, static accessibility states, scoped axe
zero, no overflow/errors/missing assets, no new artwork before selection, one
Engineering image. Shared build found D&R CSS169B over warning limit; shorter
private selectors correct it without budget changes. One corrective combined
build passed without warnings (443.66KB initial), no repeat passing test suite.
D&R title wraps clear of operator.
Layered AVIF/WebP measured bodies TCC70,024/30,815B and D&R78,643/34,659B
(desktop DPR1/mobile DPR2). Source/prompt/hash/optimizer in artwork/tcc/,
artwork/dr/, scripts/tcc-slide/, scripts/dr-slide/. Both authorized to ship
together through main/normal Cloudflare pipeline, with PROD the next integration
check. Root user's dirty checkout remains untouched.

## October 21 IPS / PowerSchool carousel gateway V1

New tenth slide follows Buildometer. IpsSlide uses real HTML IPS / PowerSchool /
Put the rules where the work happens. / Explore and existing /case-studies/ips.
Home changes only its import/template; no carousel architecture, case-study,
Bedlam, existing slide, backend, metric or below-carousel changes. One imagegen
signal-tower/admin interlocking chassis plus registered SVG moving hardware.
Selector throws, linkage transfers, one gate opens while the incompatible gate
closes/bolts: all three perceptual beats complete within four seconds. CSS only;
no animation loop/dependency/filter surfaces. Independent artwork pause, inactive/
hidden pause, first-use hydration safety, reduced motion and forced colors retained.
Layered AVIF/WebP: aggressively compressed room plus sharper mechanism strip;
mobile crop retains the one complete rule/consequence sequence below the copy.
Original/hash/prompt/crop/optimizer/previews: artwork/ips-powerschool/ and
scripts/ips-slide/. Real composite inspection caught/fixed mobile crop gravity
carry-over and a redundant display rule affecting forced colors/style budget.
Build/budgets clean; existing Carousel tests 23/23. Desktop/390px real-speed beats,
keyboard pause, light/dark, reduced motion/forced colors, scoped axe zero, no
overflow/errors/broken assets or height change. No new asset request before
selection; initial Engineering stays a single parser-discovered image.
User explicitly authorizes direct PROD release if healthy, without approval gate.

## October 21 Buildometer carousel gateway V1

New ninth gateway follows EXL; Engineering stays first/eager. BuildometerSlide is
self-contained: original period muscle-car dyno artwork, real HTML Buildometer /
Know exactly what you are doing. / Explore, linking to existing /buildometer.
Home integration is only its import/template; carousel architecture, other slides,
Bedlam, dashboard/API/formulas, providers and below-carousel composition unchanged.
No metric fetch from the slide. Responsive lazy AVIF/WebP picture with registered
mobile crop; 74,001 B desktop DPR1 / 24,507 B 390px DPR2. Original, prompt, hash,
crop/output lineage, optimizer and actual previews: artwork/buildometer/ and
scripts/buildometer-slide/. No dependency. CSS-only local blower/instrument motion
activates after hydration/first selection, pauses off-slide/hidden or independently
by keyboard-accessible artwork control. Reduced motion static, forced colors
semantic content only. Forced-colors selector specificity corrected in verification.
Build/budgets clean (443.66KB initial); existing Carousel tests 23/23. Actual built
Worker desktop/390px: one Engineering image, zero new assets before selection,
no new metric API call, unchanged carousel height, no overflow/errors/broken assets.
Light/dark environments, keyboard pause/resume, reduced motion/forced colors and
scoped axe zero passed. User explicitly approves direct PROD release if healthy.
Baseline is already-deployed public main fdbb872 (including the EXL gateway below).

## October 21 EXL LifePRO carousel gateway V1 — LOCAL REVIEW ONLY

Branch feature/exl-lifepro-gateway-v1 starts at PROD 1081b3c. Coach explicitly
requires checkpoint review before any push/deploy. One eighth slide follows TAMJ;
Engineering remains first. ExlLifeproSlide is self-contained and links to the
existing /case-studies/exl. No carousel architecture, case study, route, existing
artwork, backend or product behavior changes. Real HTML: EXL LifePRO / Fix the
right layer. / Explore. One imagegen master depicts massive old steel infrastructure
and a small precise retrofit. Two registered raster layers: cheap deep racks and
a sharper foreground/service-bay strip; original/crops/hash/prompt in
artwork/exl-lifepro/. Runtime AVIF/WebP assets are in public/assets/exl-lifepro-slide/.
Desktop background 768/1440; mobile close crop 384/768; focal bay 384/640/930.
Observed complete image bodies: desktop DPR1 56,520 B, 390px DPR2 41,893 B,
390px DPR1 WebP 34,594 B. No new dependency or image-processing framework.
Natural service openings/glass/empty slots are apertures. Separate CSS diagnostic
trace, inspection/contact and ordered lamp states add local life; no ribbons,
moving traced-wire glows, global pulse or JS animation loop. Chassis stays static.
Dedicated artwork pause is independent of auto-advance. Reduced motion/forced
colors, hidden slide/document visibility and SSR-safe first-use activation retained.
Build/budgets pass without warnings (443.66KB initial). Existing Carousel tests:
23/23. Built local Worker checks: desktop/390px, two theme environments, 4/8-second
motion frames, reduced static view, AVIF/WebP, keyboard pause/resume/CTA, scoped
axe zero, no overflow/errors/broken assets or carousel height change. No EXL asset
requests before selection; initial Engineering remains one parser-discovered image.
Original 2171×724 is preserved; a single dark padding pixel normalizes delivery
to 2172×724 without stretching geometry. Local previews are included with artwork.

## October 21 Thingamajob composite-first artwork delivery

Only Thingamajob raster delivery/optimizer/srcset changed. The approved master,
crop, CSS, aperture geometry, motion, semantic copy, loading priorities and all
other slides remain unchanged. Desktop uses 768/1440/2172 (1440 replaces 1200);
mobile stays 384/768. Focal plate quality: desktop AVIF52/WebP80, mobile AVIF48/
WebP76; wheel WebP65 and inspection record WebP60. Low-value illumination/fluid
layers are already CSS/SVG with no raster bytes. No new dependency/pipeline.
Composite comparisons cover light/dark themes, reduced-motion static views,
actual-speed motion, desktop/mobile DPR2 and genuine WebP fallback. After rejecting
the softer AVIF45 desktop candidate, selected images retain focal materials and
clean compositing edges. Full image-body totals: desktop DPR1 AVIF 182111→74370
bytes (-59.2%), mobile DPR2 50486→30851 (-38.9%), desktop DPR2 -26.5%; WebP fallback
desktop -53.7%, mobile -25.6%. Headers/page weight/paint timing are not those values.
Build/budgets pass (443.66KB initial); no Lighthouse or unrelated test campaign.
Encoding decisions and exact sizes: artwork/thingamajob/README.md.

## October 21 approved Thingamajob V1 release / shared page hero

Coach approved ce2df0e unchanged as artwork/motion. The /thingamajob introduction
now reuses ThingamajobSlide with a semantic H1, the same supporting line and no
Explore link. Existing introduction, evaluator and case-study content remain.
Hero artwork is eager/high-priority on its own route; carousel artwork stays lazy.
An interior-only shared-style pause/resume control supports longer viewing.
No art, crop, theme treatment, mechanical timing or routing change was made.
All 12 required runtime images/cutouts are tracked in public/assets/thingamajob-slide/;
apertures/motion are implemented in the tracked component, with no tmp dependency.
Production build/budgets pass without warnings (443.66KB initial). Existing
Carousel and Thingamajob integration checks: 24/24. Production deployment/read-back
is the next responsive/accessibility integration check for the new hero.

## October 21 Thingamajob carousel slide V1

Home adds one seventh slide after Impact; Engineering remains first. Existing
Carousel/PerspectiveSlide/magic/routes and Thingamajob product logic are unchanged.
ThingamajobSlide owns one original 2172×724 physical evidence-processing apparatus,
real HTML title/supporting line/link, and registered mechanical apertures: an
indexing wheel, slow glass chemistry, small evidence feed and independent relays.
No PerspectiveMagic ribbons, animation library, canvas or JS animation loop.
The gauge/drum/held record stay static. Fixed brass/steel/teal materials retain
identity; only a restrained glass reflection uses an active-theme token.
Motion pauses off-slide/document-hidden and stops with reduced motion; forced
colors retain semantic content/link. Cutouts activate only after hydration/first
use. Responsive AVIF/WebP and a 1470×490 mobile crop preserve the inspection,
intake rollers and output; fine details naturally remain desktop discoveries.
Source master/hash/prompt/optimizer and rendered previews: artwork/thingamajob/.
Destination is isolated in THINGAMAJOB_SLIDE_DESTINATION and currently uses the
existing /thingamajob#case-study-heading; no dedicated route was invented.
Build/budgets pass (443.66KB initial; 28.45KB Home lazy chunk). Existing Carousel
tests: 23/23. Built-Worker Chrome checks: 320/390/768/1440px, all nine themes at
desktop/390, focus/keyboard, reduced motion/forced colors, scoped axe zero,
no overflow/errors/broken assets or selection-height change. Engineering remains
one parser-discovered image request; no new slide assets request before selection.
Frame sequences at 0/4/8/12s confirm separate local mechanical changes.

## October 21 Buildometer completion card and composition

Home now mounts BuildometerOverview, an empty-class layout-only parent composing
BuildometerTeaser and DeploymentHistory. It owns the existing 1:2 content-driven
wrapping and passes presentation options; no data service, calculations or child
internals move into it. Parent hydration is viewport/interaction deferred; history
retains its own viewport defer/cold loader. BOM/TAMJ width relationship is retained.
Completion art now occupies normal flow between heading and responsive percentage;
point totals sit below in the same card. Container-relative type and intrinsic
teaser columns replace the cramped two-column/absolute-art geometry. Dashboard
shows seven instruments: shipped/remaining is consolidated into completion's
152/395 shipped + 243 remaining note; domain metrics/contracts remain unchanged.
Production deployments is the normal Home history heading and dashboard activation
metric label. The grid's matching native caption is visually hidden, retained for
AT; generic consumers keep their original default caption. Failed/running attempt
statuses and timestamps remain, with no change to production-source acquisition.
Build/budgets and 22 focused existing tests pass. Browser checks: 320/390/768/1247/
1248/1440px, all nine Home themes, both dashboard skins, longer 100.0% text fit,
no gauge/value collision, scoped axe zero, keyboard, forced colors/reduced motion,
pagination/page sizes, no overflow/errors, zero Home BOM API requests and one
viewport-triggered history request. Dashboard still makes one shared API request.

## October 21 Operation Pig Lips: homepage coastal palette

Home opts into src/styles/themes/_coast.scss (mixin only; no global output).
Drink-theme tokens supply the sky; shared light/dark shell/sand and sea-glass/
teal anchors supply ground/reflected light. Scoped surface roles unify existing
TAMJ, construction feature, BOM and recessed grid; the journal stays editorial.
Static gradients meet the existing header/footer atmosphere without a hard band.
Existing depth directions/shadows, control/focus/selected colors and theme
behavior remain. Living Mode drives the same variables without new JS.
Carousel/grid/teaser receive only optional CSS surface hooks with unchanged
fallbacks; no Thingamajob code, HTML, routes, data, layout ordering or dependencies
change. Forced colors remove the new gradients/shadows. Initial bundle remains
443.75KB; Home lazy chunk is 20.79KB (previous 18KB), CSS only.
Build/budgets pass. Actual desktop/390px checks cover all nine theme selections,
whole-Home scoped axe (zero violations), keyboard, forced colors/reduced motion,
no overflow/console errors, deferred single history request and no Home BOM API
request. Direct Engineering navigation has no coastal tokens; interiors unchanged.

## October 21 corrected Scrum archive and reporting windows

Replaced October 2-21 journal copy with Coach's supplied correction, including
reconstructed October 18 and one visible correction note. No parallel bad-brief
archive. The generated Home snapshot matches corrected October 21.
The old reusable status attestation is replaced by source-commit-bound summaries.
New runs read the actual PROD journal, use its last successful cutoff through the
current generation instant, and collect only timestamped first-parent main Git
changes in (after, cutoff]. Reconstructed days do not advance that window.
Unannotated changes roll up by public area without invented outcomes/plans; quiet
windows stay sparse. Same-day retries freeze the original cutoff/copy. Historical
anchors explicitly use publication-commit times because generation instants were
not retained; future entries persist exact generation cutoffs.
Schedule/Worker dispatch/workflow/Cloudflare release path are unchanged. No new
Jira, provider, measurement, model or private-source acquisition. Ten generator
checks include real October 20/21 history: sparse Oct 20; evaluator/sprite on Oct 21;
no later telemetry leakage. Two renderer tests, build/budgets and desktop/390px
journal/Home read-back, navigation, overflow/console and scoped axe checks pass.

## October 21 deployment-grid compact capabilities

DeploymentHistory adds opt-in hiddenColumns, compact and statusStripes inputs.
Defaults retain all five columns/full UTC wording. Home alone hides Target/Result,
uses a fixed 44% description column with CSS ellipsis (full DOM/title retained,
48ch ceiling), and displays MM/DD HH:mmZ in time elements with exact datetime.
Status patterns use theme foreground/background, success checkmarks and failed/
terminated text plus double edges; full result/stage remains available to AT.
SmartGrid adds optional column widths, fixed layout and row-tone hooks; default
zebra/interaction behavior is preserved. No data/acquisition/pagination changes.
Home layout CSS is unchanged: TAMJ/BOM widths match at 1440/1280/1248px; native
stacking occurs at 1247px. No startup history request, one request when viewed.
Build/budgets and 20 existing focused grid/history tests pass. Actual browser
checks cover 320-1440px, nine theme choices, long text/mixed statuses, semantic
headers/time, forced colors, hover/focus, pagination/page sizes, keyboard order
and dashboard navigation. Scoped axe: zero violations; calculated worst stripe/
state text contrast 7.46:1. Browser-only fixtures never alter persisted history.

## October 21 homepage Buildometer / deployment-history composition

Home alone restores the preserved DeploymentHistory component beside the existing
Buildometer teaser. The bottom row matches TAMJ's shared editorial 1:2 tracks/gap
when both fit (1440px: TAMJ/BOM 416px, history 832px). Native flex wrapping stacks
the row when BOM's track would fall below 24rem; no new viewport breakpoint or
component-internal changes. Source/focus order remains BOM then history.
DeploymentHistory remains viewport-deferred and uses its existing cold loader:
no startup history request, one request when viewed; no homepage Buildometer API
request. No data, dashboard, TAMJ, backend or shared grid changes.
Production build/budgets pass (443.75KB initial / 108.92KB estimated transfer).
Rendered checks: 1440/1280/1100/1025/1024/900/768/390/320px, no page overflow/errors;
desktop/390px pagination/page size, keyboard order, BOM navigation/dashboard smoke
and scoped axe pass. No new unit tests or broad regression campaign.

## October 20 theme-menu icon delivery (SCRUM-77)

Replaced nine first-open lazy SVG image requests with one shared external SVG
symbol sprite, content-hashed and immutably cached. Artwork originals remain
unchanged; 24/32px Chrome comparisons are pixel-identical. Existing labels,
pressed/focus/keyboard behavior and 24px sizing are preserved. Fixed-palette
decorative SVGs stay hidden from AT and retain color in forced-colors mode.
Generator: scripts/generate-theme-icon-sprite.mjs. Update the header reference
and exact public/_headers rule if regenerating changed artwork. Browser verifies
one request before opening and none on open, at desktop/390px. Fourteen existing
header/theme tests and build/budgets pass; scoped menu axe reports zero violations.
Evidence: docs/case-studies/djamespoer/evidence.md. Thingamajob is untouched.

## October 20 unfinished public Thingamajob evaluator

The existing Thingamajob component on Home and /thingamajob now hosts the portable
Text/URL/File evaluator, replacing the historical demo as the primary interaction.
One Evaluate action normalizes internally; results are one concise paragraph.
Construction tape and the exact working-prototype disclaimer are prominent.
Shared themes, Manrope/Inter roles and native controls apply; no startup API call.
It uses the existing same-origin /test/thingamajob intake/evaluate endpoints and
their canonical-only, fixed-workspace, usage/security controls. No protected server
implementation, private source or credential is copied into the public build.
Detailed assessments remain private in the evaluator Worker's existing R2 storage.
D1 quota failures retain input and honestly report temporary unavailability.
Classification remains v6; no paid acceptance evaluation or cached fresh result.
LinkedIn ingestion stays queued until the reported 8 PM New York reset; no probes
or plan upgrades. Six focused UI tests and production build/budgets pass.
Public case-study record: /thingamajob#case-study-heading; release tracking SCRUM-33.

## Scrum dispatch runtime binding — October 19

Cloudflare Builds secret storage is separate from Worker runtime secrets. The
configured SCRUM_BRIEF_GITHUB_TOKEN was absent from the runtime secret-name inventory.
After successful build/prerender, bind-runtime-secret.mjs passes that existing build
secret to Wrangler secret put over stdin, only in Workers Builds on main, before
the normal deploy. No credential rotation, value logging, file, or browser exposure.
Binding failure stops the build; local/preview builds do not bind secrets.
Production dispatch/publication verification pending the resulting Cloudflare build.

## Automatic production Daily Scrum / Dev Reports

Production generation/read-back succeeded for daily-dev-report:2026-10-18 at SHA
1e8d70ee717371e4dae37f982baeb9a2b4353341 / Worker ac856b47-2cb5-454b-b5a9-f372dca1c163.
Same-day retry retained exactly one unchanged record; public generation returned 401.
Actual Cloudflare schedules read-back confirmed 0 * * * *.
Initial Jira fields are unavailable (no runtime credentials). Initial deployment count is
retained as unavailable: native Workers rejected redirect:error. The same adapter succeeded
in Node, and an in-memory Workers diagnostic isolated the unsupported redirect mode.
Both adapters now use manual redirects with existing non-2xx rejection; no credential forwarding.
Preserve the first record's original availability/release metadata; do not silently repair history.

Existing Buildometer Worker owns the daily measurement collector and hourly UTC Cron,
gated to Eastern hour >=10: first daily record at 10 AM, later hourly catch-up without duplicates.
Private R2 djamespoer-daily-reports/daily-dev-reports/v1.json uses conditional ETag writes.
Prior records are immutable; same-day calls return the retained result. Authenticated run-now
POST and Cron use the same collector; public callers cannot generate records.
GET /api/buildometer/reports and dated suffix provide sanitized read-back evidence.
Buildometer has bounded native-disclosure history at #daily-dev-reports, and merges actual
daily point observations into scope/burndown/completion/shipped series. No homepage requests
or dashboard redesign. T₀ remains exactly 395/152/243/38.5%; shipped credit is still approved
ledger evidence, never automatic Jira Done inference. No historical velocity/backfill.
Existing Jira acquisition/completion replay and deployment acquisition are reused.
Live Jira credentials remain optional/unavailable; report nulls explain the gap. Production
read-only deployment credentials and run-now token are secrets, never browser values.
The old GitHub editorial workflow is manual-only; its prior Journal/component remain intact.
Focused verification: server typecheck, 23 server checks, 2 existing dashboard tests and
build/budgets pass. Production acceptance requires real authenticated generation, immutable
same-day retry/read-back and live desktop/390 report rendering; use the retained archive
as the flight recorder rather than inventing dates in this handoff.
Operational details: docs/buildometer/daily-report.md. Release/promotion authorized.

## Homepage Buildometer teaser

Bottom-of-content linked card reuses InstrumentCluster with one compact completion instrument,
theme tokens and native whole-card RouterLink semantics. No primary-nav addition or full Dashboard on Home.
The existing approved-ledger generator also emits a tiny typed summary using the same API calculation;
Home shows 38.5%, supporting points and the actual observation date without any provider/API fetch.
Prerendered markup remains readable before JS; teaser hydration/code loading waits for viewport/interaction.
Default full-dashboard instrument behavior is unchanged. Build/budgets pass with no warnings;
two existing dashboard/instrument tests pass. Local real-Worker desktop/390 checks confirm native
keyboard navigation to /buildometer, zero Home Buildometer requests, one detail-page API request,
no overflow/browser errors and zero scoped axe violations. Desktop/mobile rendered cards inspected.
Approved T₀ ledger and totals are unchanged. Production promotion authorized for this teaser only.

## SCRUM-53 approved known-project T₀ baseline — October 18, 2026

Owner-approved item-level scope is persisted in scripts/buildometer/project-ledger.json:
84 members, 395 points total, 152 shipped, 243 remaining, 38.5% estimated complete.
Actual T₀ is 2026-10-19T00:10:06Z (October 18 Eastern); no historical estimates or shipment dates are invented.
Rigby children SCRUM-123–127 carry 3/5/8/13/5 points under unpointed SCRUM-119.
SCRUM-37/38 and overlapping SCRUM-93 are excluded, as are protected standalone Thingamajob,
Erica, samples, duplicates and epic rollups. SCRUM-25/65 remain estimated but non-shipped;
zero estimates remain unchanged. All 84 Jira point/parent/shipped-status mappings were read back without mismatches;
23 previously To Do shipped records were reconciled to Done now, with administrative T₀ history metadata.
Finite boundaries and exclusions are recorded in Jira comments. Do not interpret these administrative
transitions as newly shipped work or reconstruct historical velocity from T₀ estimates.

The build validates/projects the Git ledger into aggregate-only public/data/buildometer-project.json.
The existing Worker/API applies this independently of retained Jira throughput/bug data; browser still
makes one API request and homepage none. Whole-story shipped credit, known total, remaining,
gross additions/removals/reestimates, net scope change and prospective remaining-point series are exposed.
T₀ has one visible chart point and accessible table, no invented historical curve or ideal line.
Explicit approved observations use npm run buildometer:observe with a complete member snapshot and reason;
builds/page requests never advance its date. Committed baseline/prior observations are immutable.
No automatic daily observation acquisition is claimed. Velocity remains unmeasured.
Focused verification: server typecheck, 18 server tests, 2 existing dashboard tests, build/budgets,
real Worker/Chrome desktop and 390px with approved values, one API, no homepage request,
keyboard table/focus, zero scoped axe violations, overflow or browser errors.
Production promotion is authorized for this contained measurement slice; no unrelated feature work.

## Approved theme-menu artwork integration ? October 18, 2026

Nine approved fixed-palette SVGs are copied unchanged to public/assets/theme-icons/, including the revised Dusk-to-Dusk day cycle. Header options use decorative 24px img elements (empty alt, aria-hidden), reserved dimensions and native lazy loading. Existing labels, aria-pressed, selection/focus/close behavior and 44px targets remain unchanged. Only header template/styles and assets change runtime behavior. Build/budgets pass (441.79 kB initial, 108.53 kB estimated transfer); 14 existing header/theme tests pass. Chrome desktop/390px checks exercised all nine themes, icon loads, selection, Tab/Enter/Escape, outside close, focus return and visible outline: zero CLS, overflow or browser errors.

## Buildometer first implementation - October 18, 2026

Lazy /buildometer provides a large completion instrument, real seven-day retained deployment counts/history, recent dated Product Journal excerpts, and explicit unmeasured pace/scope/bug instruments. No complete public Jira scope/estimate/lifecycle snapshot exists; no percentage, story counts or bug rates are invented. Completion policy is versioned committed scope only; see docs/buildometer/metrics-and-design.md for formulas, unavailable inputs and decisions. Journal links to the new route; homepage unchanged. Existing deployment/journal artifacts and release refresh pipeline reused, no backend changes. Initial raw bundle remains 441.79 kB; new route chunk about 21.3 kB/6.5 kB transfer. Six focused model tests and build/budgets pass. Desktop/390px Chrome direct+SPA, real-count integrity, eight-theme reflow, focus, reduced motion, forced colors and source-error/retry checks pass; two main-content axe checks zero violations. Homepage requests neither Buildometer chunk nor history data. No Lighthouse.

## SCRUM-120 - Buildometer instrument skins - October 18, 2026

One normalized DashboardMetric array feeds one reusable semantic InstrumentCluster. Eight compact primary metrics precede interpretation/evidence/methodology. Night Driver is the complete K.I.T.T.-inspired reference (segmented scale/scanner/recessed chassis); Workshop proves analog/host-theme switching. Recipes load dynamically on selection; values/data loading are independent and unchanged. No fake completion or health values. Native selector, HTML text values, reduced motion and forced colors supported. Other named cockpit concepts remain future artwork, not empty choices. Eight focused tests; desktop/390px switching/no-refetch, four scoped axe runs zero violations, eight-theme reflow, focus/motion/forced-colors checks pass. At 1440x900 all primary instruments fit above fold. See docs/buildometer/metrics-and-design.md for architecture and preserved decisions.

## SCRUM-120 data/API and native charts - October 18, 2026

Buildometer Page consumes portable BuildometerDashboard; lazy singleton data store shares one /api/buildometer result with page details/journal. Presentational children fetch nothing. New exact-path Worker API normalizes Jira and existing sanitized deployment evidence independently, single-flight/15-minute reuse. Real connected Jira capture: 121 issues, history accounted for all 121 (one failed request resolved to explicit zero history on a smaller retry); only audited public aggregates committed. Current inventory 16 done/85 open; no approved completion denominator/estimates/real sprint baseline. Bug label supports one open and two resolved, mean classification-to-Done 51.2h; rework unknown. Native SVG/table charts cover throughput, shipping, bug events/open trend/durations; burndown line renders only valid committed series, currently unmeasured. No new skin work. Runtime Jira credentials absent in local user environment and production secret list; fallback explicitly shows dated snapshot, never live. See docs/buildometer/data-api.md for endpoints, derivations, privacy audit, source coverage and exact secure configuration. Existing deployment pipeline unchanged; homepage remains isolated. Server typecheck and seven focused server tests plus ten Angular tests pass. Local Worker/API desktop/390 checks: one request, no skin refetch/private requests, zero scoped axe violations, no overflow/errors; valid burndown fixture renders an actual line and is not published.

## Buildometer historical throughput / bug correction - October 18, 2026

Only throughput/bug derivation and their presentation/methodology changed. Shared event replay counts eligible historical non-Done to Done transitions regardless of current state; duplicate Done entries require an actual reopen before another completion. Ever-classified Bug/type-label membership survives removal. Closed classification/reopen-to-Done cycles remain samples after reopen; open cycles excluded. UI prominently shows resolved cycle count, distinct issues and a sparse-sample warning. Complete refreshed capture audit: 122 issues/189 history entries (full-field pagination plus updated-time-verified history reuse; one new open story has explicit zero history) (27 status, five label, one type changes); no historical bug removal/recompletion exists in this snapshot. Actual headline remains one completion/7d and mean 51.2h, n=2 cycles/two issues; no invented events. Source event timestamps retained; snapshot refreshed at 2026-10-18T17:30:16.117Z. Inventory is now 16 Done/86 open due solely to the additional open story. Runtime Jira credentials remain absent. No scope/velocity/burndown/completion or deployment changes. Verification: 15 focused server tests and server typecheck pass; build/budgets pass (441.87 kB initial, unchanged). Final local Worker desktop/390 checks show one API load, no skin refetch, no homepage API request, no overflow/browser errors and zero scoped axe violations. Sparse-sample text is visibly present at both widths. Checkpoint is for review/push; not a deployment instruction.

## Purpose

This is a concise, repository-local continuity document for James, ChatGPT, and Codex. It records the engineering state needed to resume work without reconstructing chat history. It is not a transcript, backlog, or replacement for Jira. See `AGENTS.md` for authoritative standing project instructions.

## Mobile pre-paint startup pass 2 ? October 18, 2026

Two bounded changes from 206428e: App incrementally hydrates Footer on mobile viewport/interaction (desktop immediately), while CookiePreferences moves unchanged into the immediate app shell so first-visit behavior stays intact. Cookie settings continue sharing the same service. Full interior route configuration moves verbatim to app.routes.interior.ts behind a componentless lazy route; Home keeps its original full-match route/metadata. Initial bundle 450.33 -> 441.41 kB raw and 110.17 -> 108.39 kB estimated transfer (-8.92/-1.78). Footer 4.01 kB and interior routes 6.38 kB are lazy; browser confirmed neither requests at initial 390px startup. Eager service count is not claimed lower; savings are component hydration/code parsing. Local timing samples were noisy with no reliable total main-thread improvement claim.

Build/budgets, 12 existing footer/cookie tests and two render-helper tests passed. Desktop/390 browser checks: parser Engineering single request, first-visit dialog immediate/single instance, footer unhydrated until needed on mobile, viewport hydration/cookie reopening/accessibility disclosure work, SPA about/engineering/home and keyboard skip focus pass, zero CLS/overflow/console/hydration errors. Desktop keeps full Bedlam/magic/carousel behavior. No changes to Engineering picture, prerender config, existing mobile profile/5s/8s scheduling, Thingamajob, history or backend. No Lighthouse, broad profiling or unrelated stale-test repairs.

## Mobile delivery profile ? October 18, 2026

Preserves the deployed mobile Bedlam profile (3 layers/1 filter vs desktop 6/3). MobileDelivery supplies <=600px capability and a 5-second post-render quiet window. Homepage opts into incremental hydration for five noninitial carousel outlets; initial Engineering remains eager with parser-discoverable picture. Static HTML for every slide remains intact; mobile hydrates later slides on selection, desktop eagerly. Active context gates mobile magic; its existing paint/idle scheduler now runs only after the quiet window. Mobile rotation waits for that window, explicit Play can start it; manual controls remain immediate. Scrum preserves server-rendered text and hydrates on viewport/interaction on mobile, immediately desktop. Mobile GA loader waits 8 seconds after portfolio-ready then idle (2-second timeout), existing queue unchanged. Living-theme module remains opt-in; no additional theme engine. No Thingamajob/history/backend changes.

Build/budgets and existing carousel/Bedlam 28 tests plus render-helper 2 tests passed. Production-origin browser check (GA network stubbed) at 390: initially one of five perspective components hydrated, zero magic, Scrum unhydrated, analytics absent; later-slide hydration and all image navigation work, magic after 5 seconds, analytics at ~8.6 seconds. Desktop initially five perspective components/magic and Scrum active. Parser Engineering single fetch, zero CLS/errors/overflow; nav/skip/reduced motion and queued analytics passed. Initial build bundle 450.33 kB raw/110.17 kB estimated transfer vs prior 441.55/107.85 (+8.78/+2.32); incremental hydration has framework overhead, benefit is deferred work, not a claimed network-size reduction. No Lighthouse/broad profiling/stale-test fixes. Coach/QB owns authoritative performance measurement.

## Mobile Bedlam profile ? October 18, 2026

At <=600px, the same seeded engine keeps the nearest/deepest nebula, rays and static grain: three rendered layers/one SVG material filter versus desktop six/three. Mobile disables rings/particles and caps configured density at 0.4; default particles were already off. Existing recipe, geometry, palette, motion and silhouette shadows unchanged. Browser-only media query selection in afterNextRender preserves identical initial SSR/hydration markup (full recipe until browser profile selection); resizing restores desktop without persistence. Only bedlam.ts implementation changed; no CSS/template/engine changes. Eight themes desktop/390 checked: zero CLS/overflow/console errors, mask containment intact, resize/reduced-motion/forced-colors passed. Build/budgets and five existing Bedlam tests passed. Initial bundle 441.55 kB raw/107.85 kB estimated compressed, ~0.48/~0.18 kB above baseline; benefit is ongoing rendering/compositing, not network reduction. No Lighthouse or broad profiling.

## Homepage static prerender ? October 17, 2026

Angular 22.2.1 static output prerenders only `/`; main.server.ts is build-time bootstrap, no runtime rendering server. Client hydration enabled; interior routes map via public/_redirects to Angular's index.csr shell (clean `/index.csr` target avoids host canonical redirect). Wrangler stays asset-only with SPA fallback. Existing stylesheet/route hints process both shells; removed scripted Engineering preload. Carousel browser media query/timer setup waits for afterNextRender. Perspective magic recognizes parser-loaded images whose load event preceded hydration. Page layout uses TransferState to avoid a measured independent/container flip during hydration. Actual Wrangler Chrome desktop/390 with JS held back: parser image request, same image node hydrated, one Engineering request, five lazy slides, zero CLS/errors/overflow/history requests. Pause/manual/play and deferred magic passed; reduced motion, skip focus and SPA home/about/home passed. Build/budgets, carousel 23 and render helper 2 passed. Existing app suite 18/24: six stale failures reference retired hero/history and old EXL/IPS headings; not expanded/repaired in this scope. Initial JS/CSS 441.07 kB raw /107.67 kB estimated transfer (hydration costs ~9 kB compressed). Deployment History remains parked; protected paths untouched.

## Deployment History parked ? October 17, 2026

Removed homepage section, import and spacing. Reusable grid/component, snapshot and generation pipeline retained unchanged. Component requests its cold loader only on viewport intersection after rendering, with teardown; no preload or explicit high priority existed. No Buildometer placement. Build/budgets and nine existing focused tests passed. Desktop/390 homepage checks after scrolling: no history DOM/preload/request, overflow or console errors. No Buildometer placement.

## Homepage mobile delivery ? October 17, 2026

Homepage-only mobile picture sources: 384/768/1200px AVIF q26 and WebP q48, metadata stripped/opaque, generated from unchanged canonical 2172px art by scripts/optimize-home-artwork.mjs. New /assets/perspectives/mobile/* cache lifetime one hour; desktop assets/policies unchanged. At 390px DPR2 Engineering 11916?5564 bytes (-53.3%), Creative Town 255464?14123 (-94.5%). Mobile-only Engineering preload in build HTML; no other slides preloaded. Existing SVG/material magic moved intact into native Angular @defer chunk (8.06 kB raw/2.73 kB estimated transfer). Mobile homepage waits for base image load, two paint callbacks and idle (1500ms bound); desktop/non-home activates immediately. Reuses selected image URL; carousel state is not touched. Deliberately blocking magic proved base visibility, manual navigation before enhancement, current-slide activation and zero CLS. Build/budgets, carousel 23 tests, render helper 2 tests, homepage DPR1/2/3 and desktop, all six slides, Pause/Play/reduced motion, and scoped carousel axe passed. No interior performance sweep or Lighthouse run; authoritative live performance baton to Coach/QB. Font/Bedlam payload unchanged.

## Perspective magic ? October 17, 2026

Canonical artwork and shared renderer unchanged. Engineering uses brighter/wider shaft and rail travel at 4.8/6.2/5.5s. UX paths use 6.8/9.4s independent timing and opposite light direction. AI ribbon/output flow uses 4.6/6.1/3.7s with strongest material brightness. Impact ridge/wake regions removed; three artwork-traced crater clips use narrow overlay-blended rim sweeps plus source-image wall shading/parallax at staggered 8.6/6.7/7.9s. CSS consolidated within existing budgets. All eight themes desktop/390, carousel/interior registration, pause, reduced motion, forced colors and scoped axe passed. Accessibility region metadata unchanged; frozen frames pixel-identical to prior PROD at both widths. Base assets untouched; no dependencies or JS motion loop added.

## Bedlam polish ? October 17, 2026

Production seeded CSS/SVG implementation retained. Bedlam scene opacity 0.72 to 0.648 (-10%); animation duration divided by 1.2 (+20% speed), engine/config/geometry unchanged. Added transparent emission wrapper: light mode uses display:contents; dark mode masks the existing field to the canonical wordmark at the original inset, with shared silhouette-only theme drop shadow. No dark navbar radiation/panel. Forced colors hides emission and retains plain canonical identity. Build/budgets clean; all eight themes at 1440/390 inspected, no overflow/errors; dropdown stacking, reduced motion and forced colors pass. Root protected worktree preserved.

## Button icons ? October 17, 2026

Approved @lucide/angular 1.59.0 replaces the requested legacy package because lucide-angular rejects Angular 22. Eleven named standalone icons only: Menu, ChevronDown, Download, Mail, ExternalLink, ChevronLeft, ChevronRight, Pause, Play, X, Accessibility. Shared 18px decorative currentColor SVG pattern; original labels, focus and button borders preserved. Header, carousel, grid pagination, cookie close, footer accessibility and existing hero actions updated. Build/budgets passed (386.57 kB raw / 95.89 kB estimated initial transfer; about +43.61/+3.33 kB). Focused control tests 55 passed after stale case-study route expectations were aligned. Eight themes desktop/390, keyboard, forced colors and four scoped axe regions passed with no overflow/errors. No protected/API changes.

## Editorial depth pass ? October 17, 2026

Shared flush/card/feature/inset roles extend the existing theme lighting tokens. Pardon the Dust moved below the opening row into a padded full-width feature with asymmetric desktop layout. Selected case-study outcomes/decisions and perspective evidence summaries receive opt-in depth; constraints use inset treatment. Content unchanged, most sections remain open. Related-page links use restrained underline feedback, disabled under reduced motion. Fixed the pre-existing router-input undefined title default so case studies retain H1s; refreshed stale TCC content expectations. Build/budgets and existing renderer tests 6/6 passed. Eight themes at 1440/390 plus eight representative routes checked: below-fold placement, no overflow/errors, one H1, scoped axe clean, 3px focus, reduced motion and forced colors. Protected implementation, carousel, Bedlam and journal code untouched.

## Public typography/button checkpoint ? October 17, 2026

Shared resting button borders now use theme-derived 24% alpha (18% in dark themes), hover 60%, pressed/selected full control border. Focus, geometry and grid borders remain unchanged. Locally packaged Latin variable Manrope serves display/navigation/buttons/labels; Inter serves body/dense reading. Optional font display avoids late swapping. Production build/budgets passed; all eight themes at 1440/390 checked for reflow, button state separation and 3px keyboard focus; header/footer scoped axe zero violations, forced colors and interior route smoke passed. No protected/backend changes.

## Current Objective

TCC production acceptance follow-up: James reported Lighthouse 98 Performance, 100 Accessibility/Best Practices, 92 SEO, PWA 3/3, with a root-only canonical. Shared route metadata now generates the production canonical per route, omitting query/fragment; static root canonical removed. Focused metadata 16/16 and full Angular 189/189 passed. Approved TCC content is unchanged. Production browser canonical and repeat Lighthouse acceptance remain pending after shipment.

TCC: approved James/DTS authored copy is implemented at `/work/tcc` using the existing lazy resolver and case-study presentation. Final Oregon research corrections, company-standard BA/UX adoption, Vertex Angular 8 completion, and corporate-site attribution boundaries are preserved. James/DTS approved rendered local content and visual presentation; shipment authorized. Final local verification: Angular 188/188, Node 151/151, production build and budgets passed. TCC SHIPPED at f4a6ab7f84e626b8bbbca00f0ac3d609623f4468: public Workers Builds check completed successfully for that exact SHA; production /work/tcc returned HTTP 200 and served the approved lazy content. Browser surfaces are unavailable here, so production axe/Lighthouse results are not captured. Dreyer & Reinbold is now the active Work content lane; no new content implementation started. IPS and Dreyer & Reinbold remain scaffolds awaiting approved content. No private evidence is imported by the application.

Production acceptance update: the initial stale-history defect is verified resolved by James's live 29-attempt grid observation. Earlier pending-live statements below are historical. SCRUM-63 Jira has not been changed in this documentation task; the next refresh's completed retry state is still to be checked.

James reports production acceptance for `08e134c34d51035c129e261274de4953db252f5f` after an unchanged Cloudflare retry: Lighthouse 99/100/100/100, Agentic Browsing 3/3; axe-core 4.13.0, WCAG 2.1 AA, Best Practices ON, all reported issue counts zero. Records are in `docs/milestones/2026-10-09-accepted-content-and-history-refresh.md` and `docs/case-studies/djamespoer/evidence.md`; original screenshots await James/DTS placement. No production timing metrics are inferred. James subsequently confirmed SCRUM-63 refreshed production history: 29 attempts, Oct. 7 records restored, failed 08e134c and its successful retry preserved separately. The retry currently shows in-progress/stage unavailable because acquisition preceded completion. This documentation shipment should capture its completed state on the next refresh; that follow-up verification remains pending.

Accepted-only shipment authorized: shared case-study authoring foundation, accepted djamespoer.com content/navigation, all six functional carousel slides, and SCRUM-63 refresh lifecycle. EXL authored content remains local and excluded; production retains its scaffold. James confirms Cloudflare build-only account/read-secret configuration is complete. Live refresh and deployed JSON/grid acceptance remain pending the normal main build; no local credential duplication is required.

James/DTS shipping amendment: the five non-Creative slides are FUNCTIONALLY ACCEPTED FOR CURRENT SHIPMENT ? VISUAL REDESIGN DEFERRED TO PRETTY PASS. Creative V2 remains accepted. All six current Home slides ship as-is; no design, content or artwork changes are authorized by this amendment.

James/DTS accepted the rendered djamespoer.com case-study content. Further editorial changes are frozen; visual/presentation work is deferred. The Work dropdown label is exactly `djamespoer.com`, with route and order unchanged. EXL content acceptance remains separate.

Current resolution (2026-10-09): SCRUM-61 is Done as expected intentional visual containment at the 48rem compact breakpoint; James retains suppression, with no proven mobile data/battery savings. Responsive particles are a possible future enhancement, not a ship requirement. The rejected responsive experiment is removed from product source and preserved only under ignored `tmp/scrum-61-responsive-particles-experiment/`. SCRUM-58 is Done after human acceptance of responsive Smart Grid behavior. SCRUM-63 has its root cause and locally verified refresh fix documented in Jira; it remains open pending build-only configuration, shipment, live production refresh verification and deployed JSON/grid acceptance. The current deployment?s final outcome may lag by one successful refresh/build.

Bug queue pass (2026-10-09): SCRUM-63 confirmed missing build-time snapshot generation; `prebuild` now mandates sanitized atomic history refresh in documented Cloudflare main-build context before timestamp/Angular compilation. Local/preview builds stay offline; failed production refresh blocks build and preserves last-good bytes. Requires build-only `DEPLOYMENT_HISTORY_READ_TOKEN` plus `CLOUDFLARE_ACCOUNT_ID`, without replacing Wrangler's token. Agent has no inherited manual token/account input; no live refresh or asset change. Main-build current-attempt final status necessarily lags until a later refresh. SCRUM-61 diagnosis finds intentional <=48rem visual-composition suppression in commit 9478254, not proven CPU/data-saving intent: TypeScript still loads/initializes on narrow viewports unless reduced motion is requested. No Hero code changes in this pass; earlier responsive experiment is rejected for shipment and preserved outside product source. James accepted retaining suppression; SCRUM-61 is Done. See `docs/bugs/2026-10-09-history-refresh-and-hero-particles.md`. Content/artwork and SCRUM-58/67 untouched; no push/deploy.

Bug-pass verification: focused Node 51/51; unchanged Hero 3/3; Sass 8/8; separate compiled committed-Hero CSS confirms intentional compact/reduced-motion suppression. Production build passed without budget warnings (279.08 kB initial / 75.42 kB transfer), explicitly offline in local context. Full Angular not rerun because no application behavior changed. Timestamp restored; real 19-row snapshot/hash unchanged. Formatting/whitespace checks passed. No commits; external production read-secret setup, shipment and live JSON/grid verification remain outstanding; Hero policy is resolved.

Overnight queue (2026-10-09): five provisional Perspective visual candidates are composed on Home without changing Carousel; Engineering uses linked blueprint nodes, UX a horizontal journey, Accessibility stationary shimmer, AI diagonal triangles, Impact rising squares. Visible-only particle initialization, offscreen/tab pause, local animation pause and reduced-motion suppression are consumer-owned. Creative is an unchanged copy of approved Larry V2 (hash verified); no generation/iteration or SCRUM-67 implementation. Browser/device visual acceptance remains pending. `/work/exl` now has substantive authored SCRUM-68 draft content; `/work/djamespoer` has evidence-backed current-project draft content, first above EXL in Work index/navigation. Existing lazy CaseStudy resolver/validation is reused, with no career dates or unsupported outcomes invented. Private source-linked IPS/TCC/D&R evidence piles and questions are ignored under `career-source/research/2026-10-09-overnight/`; originals untouched. See `docs/content/2026-10-09-overnight-content-handoff.md`. Focused candidate/carousel/app tests 43/43; final focused candidate/content/Work/Header tests 46/46; full Angular 189/189; Sass 8/8; production build passed without budget warnings (279.08 kB initial / 75.48 kB transfer). Prettier and whitespace checks passed; timestamp restored; approved snapshot unchanged. No commits/push/deploy; mixed pre-existing work preserved for review.

Historical experiment record (superseded by the current resolution above): SCRUM-61 responsive Hero particles fix was implemented locally for Desktop Sally review; no commit/push. Root cause: the existing 48rem artwork-compact rule intentionally hid the particle container. Compact artwork now uses a centered image-ratio plane shared by image, shade and clipped particles; size container units compute the same cover scale as the 1672x941 source image. Desktop uses display:contents for the wrapper, retaining prior containing-block geometry. Reduced-motion CSS suppression and the existing TypeScript initialization gate are unchanged. No device sniffing, new library, content or particle-config changes. Focused Hero tests passed 3/3; Sass tests 8/8; full Angular 178/178; production build passed without warnings (277.50 kB initial / 77.13 kB transfer). Generated CSS confirms compact sizing without display:none, with reduced-motion display:none preserved. Generated timestamp restored. Samsung/iPhone visual alignment, rotation/resize and reduced-motion acceptance remain pending; no real-device result claimed. Unrelated case-study/readiness and naming changes remain in the working tree unchanged.

Case-study EXL handoff readiness review found only two concrete authoring gaps: ordered lists and runtime checks for inaccessible/malformed evidence. Local uncommitted changes add optional `listType` (default unordered) and fail-fast typed-authoring validation at the CaseStudy input boundary. Validation requires nonempty text/labels/alt, positive integral image dimensions, site-root or HTTPS evidence URLs without credentials/private archive paths, and omission of empty unsupported sections. Existing placeholder content, route resolvers, styling and career claims are unchanged. The ordered-section model already covers role/product context, challenges, constraints, contribution, engineering/UX/accessibility/modernization decisions, collaboration, outcomes, technologies and related material as authored text/lists/evidence; no dedicated employer fields or content ingestion added. Asset availability/public-use authorization and qualitative text/alt review remain human responsibilities, not inferred by the validator. Focused tests 27/27; full Angular 175/175; production build passed without warnings (277.47 kB initial / 77.15 kB transfer). CaseStudy/content remain lazy; generated timestamp restored. No SCRUM-61, archive, milestone or trace changes; do not commit/push pending review.

Reusable Work case-study foundation is implemented locally for review after the SCRUM-59 navigation commit. `/work` is now index-only; the four `/work/*` routes lazily resolve placeholder content and load one standalone CaseStudy shell. Its readonly model separates a title/optional introduction from ordered, optional narrative sections (paragraphs, lists and optional public evidence links/images). Content owns section headings and order; no mandatory employer narrative, HTML injection, archive ingestion or new career claims. Existing six scaffold sections/copy are preserved. Images require alt text and intrinsic dimensions, scale responsively and load lazily; authoring must use explicitly approved public assets/URLs, never private archive paths. Metrics/technologies/lessons can be supplied as factual text/lists without new widgets. Real content, nested/custom layouts, asset publication and visual polish remain deferred.

Focused case-study/routing/shell/bootstrap tests passed 25/25; full Angular 157/157 across 13 files. Production build passed without budget warnings (277.47 kB initial / 77.15 kB transfer); CaseStudy and its placeholder content remain separate lazy chunks. Blocking initial navigation, Perspectives, Header, Hero/particles and shell landmarks are unchanged. Generated build timestamp restored. No Career Truth Archive material, milestone evidence or traces touched; no commit/push. Browser/axe acceptance of the new shell remains pending.

SCRUM-59 human-acceptance cleanup preserves the ASCII Resume label. The Menu toggle now uses a decorative inline SVG hamburger with an accessible Menu name, remains hidden above the existing 64rem navigation breakpoint, and keeps its disclosure behavior. Shared native-button chrome lives in `src/styles/base/_buttons.scss`, emitted once by the base index; Accessibility, navigation, Carousel and Smart Grid pagination inherit it. Component-specific placement, current-slide state, grid aria-disabled behavior, global focus styling and Hero anchor variants remain local/unchanged. Latest checks: focused Angular 44/44; Sass foundation 7/7; full Angular 154/154; production build passed without warnings (277.21 kB initial / 77.03 kB transfer). Generated timestamp restored. Further manual acceptance remains pending; no commit/push.

SCRUM-59 navigation/routing foundation is implemented locally for review; do not commit/push yet. Primary navigation now separates Work from the six existing Perspectives and includes Home, About, the existing r?sum? download and contact email. Native button disclosures expose expanded state, use normal Tab order, close on Escape with focus recovery, close when focus leaves navigation, and reset after successful routing. One shared DOM tree becomes desktop flyouts or a mobile Menu/stacked-expandable navigation through the existing 64rem `navigation-wrap` Sass policy; no viewport-width JavaScript or ARIA menu roles. The singleton header owns its unique disclosure target IDs.

Lazy `/work` renders four whole-card links; lazy `/work/exl`, `/work/ips`, `/work/tcc` and `/work/dr` reuse a route-data-driven case-study scaffold with context, problem, role/responsibilities, decisions, implementation and outcomes/evidence placeholders. A separate lazy `/about` placeholder provides the requested navigation destination. No career facts/source archive content were consumed. Home and all six Perspective routes, shell landmarks/skip link and blocking initial navigation remain unchanged. Thing-a-ma-JOB, case-study content/polish and SCRUM-50 automation remain deferred; milestone evidence and untracked traces are untouched.

Verification: focused navigation/Work/shell/bootstrap tests 28/28; full Angular 151/151 across 12 files; full Node 141/141; production build passed without budget warnings (276.64 kB initial / 76.77 kB estimated transfer). Home, Work, About and ProofPage remain separate lazy chunks. Generated build timestamp restored. Browser visual, narrow/reflow, real keyboard/screen-reader and axe acceptance still required; DOM tests do not establish those results.

SCRUM-50 documentation/evidence portion for the accepted initial-route CLS remediation is complete in [the milestone record](docs/milestones/2026-10-07-initial-route-cls-remediation.md). It separates baseline production, post-fix local optimized-build and final production evidence, explicitly records missing captures, and preserves James's exact-SHA Cloudflare acceptance. [The archive convention](docs/milestones/README.md) requires final production Lighthouse and axe evidence tied to the exact deployed SHA at every sprint close. SCRUM-50 remains incomplete: automated collection and incorporation into normal Scrum acceptance criteria/workflow are still outstanding. No report exports/screenshots were available; none were fabricated. Raw `traces/` remains untracked.

Blocking initial-navigation experiment passed James's clean local optimized-build browser measurement. `app.config.ts` enables `withEnabledBlockingInitialNavigation()` to prevent the measured empty-shell-to-lazy-Home transition. Home and all proof routes remain lazy; no layout placeholders/heights, footer hacks, Sass, Smart Grid, images, particles or Carousel changes. The real-bootstrap regression test holds the Home loader pending, verifies that the shell is not created until release, then checks Home, landmarks and skip-link target. Final focused tests passed 10/10; full Angular suite passed 135/135 (11 files). Production build passed with no budget warnings: 266.57 kB initial / 74.74 kB estimated transfer, Home still a 29.83 kB lazy chunk and proof-page 947 bytes. Generated build timestamp restored. Formatting/whitespace checks passed. Tradeoff: initial shell availability waits for the selected route; no accessibility markup/focus changes. Committed and pushed as `6facda597f1a21007384cc86f6fcfbbf04343398`; James accepted the remediation in production. Supplied `traces/` files remain untracked and must not be staged or committed.

James-reported browser results: clean Incognito production baseline Performance 92, Agentic Browsing 2/3, FCP 0.5s, LCP 0.7s, TBT 0ms, CLS 0.17 and Speed Index 0.5s; production trace independently reproduced approximately 0.17014 CLS from shell/footer paint before lazy Home insertion. Local optimized build with blocking initial navigation: Performance 100, Agentic Browsing 3/3, FCP 0.5s, LCP 0.8s, TBT 0ms, CLS 0 and Speed Index 0.5s. Conclusion: the local experiment eliminates the measured initial layout shift, with unchanged FCP and a 0.1s LCP difference across these runs. These are James's measurements, not agent-run audits. Final production acceptance: Cloudflare build succeeded and deployed the exact approved revision `6facda597f1a21007384cc86f6fcfbbf04343398`; Lighthouse Performance 99, Agentic Browsing 3/3, axe 0 issues. James accepted the initial-route layout-shift remediation in production. No final numeric production CLS or other metric values were supplied, so none are inferred.

SCRUM-58 is implemented and awaiting review: reusable Smart Grid rows become labelled full-width cards at the existing 40rem `content-stack` transition. Native table markup/caption/scopes remain, with instance-specific column/row header IDs and explicit `headers` associations. Focused accessibility review removed redundant descendant roles; only `role="table"` remains as a targeted safeguard for the documented table-display mapping concern. Native row groups, rows and header/data cells supply their own semantics. Visual labels are metadata-derived and aria-hidden. Updated focused tests passed 11/11, including ID/reference isolation and visible content outside aria-hidden labels. Current iOS/VoiceOver necessity/support is not established by DOM tests; real-device verification remains pending. Card CSS is unchanged by the review. Desktop layout, typography, pagination and consumer behavior remain unchanged. No Carousel, CLS/performance, provider or snapshot work occurred. Do not commit/push or start other work without approval.

SCRUM-58 verification: focused Smart Grid tests passed 11/11; full Angular suite passed 134/134 in ten files; production build passed without warnings (266.12 kB initial, 74.68 kB estimated transfer). Prettier/diff checks passed. Sass API is unchanged. Compiled narrow/desktop rules were inspected, but runtime visual/overflow inspection at 400px and desktop is blocked because no browser is available in this session; opening the in-app browser failed. Real-device visual, keyboard and VoiceOver/table navigation acceptance remains required. The approved 19-row snapshot hash remains `5540eb32ceae93f2f73fae6e1a5c4fc1999f63cf46ef29e4994ac043eaa85793`. Build-info timestamp is generated noise. No Cloudflare call, snapshot refresh, commit or push.

Current authorized work: Sass remediation Chunk 1 is implemented and awaiting James's review. The non-emitting public Sass foundation centralizes the existing 32/40/48/64rem responsive policy, shared compile-time values, elemental cascade and protected visually-hidden utility. Hero hidden content now begins with its h1. No CLS, shell/skip-link, wrapper, Carousel architecture, Smart Grid markup, deployment-history or dependency changes were made. Do not begin another remediation chunk or commit/push without approval. Older SCRUM-40 entries below are historical and do not describe this remediation's current status.

The implementation sequence is:

1. Finish the reusable page/container and semantic landmark architecture.
2. Implement primary navigation.
3. Scaffold the six portfolio point-of-view routes.
4. Build the homepage carousel shell.
5. Move and integrate the existing construction hero experience into the carousel.

Steps 1 through 4 are complete. SCRUM-39 is complete and approved. SCRUM-40 remains current; SCRUM-23 remains pending. James approved the simplified Cloudflare build-history sanitizer architecture. The schema-v4 implementation is ready for review: provider UUIDs become deterministic public attempt identities, revisions become optional short display values, terminated remains distinct, and optional pagination metadata no longer gates usable history. Historical forensic research is retained but bypassed. No live request or production snapshot generation occurred. Next: review, then one manual read-only diagnostic before separately approving snapshot generation.

## Current Repository State

- The repository contains one Angular 22 standalone application. `src/main.ts` bootstraps `App` with providers from `src/app/app.config.ts`.
- `src/app` contains the root app files, `components/`, `layout/`, and generated build information. Component templates and SCSS are colocated with their TypeScript files.
- The root `App` is the application shell. It renders the skip link, active `Header`, `Page`, and active `Footer` in that order.
- `src/app/components/header` contains the single `<header>` landmark. The site-name link points to `/`; a named primary `<nav>` contains the six approved POV links in order; LinkedIn remains an external utility link outside the nav.
- `src/app/components/footer` is an implemented site footer containing a `<footer>` landmark, copyright text, and a button-controlled accessibility statement rendered as a labelled `<section>`. Its open state is currently a plain boolean.
- `src/app/components/hero` is the implemented construction experience. It renders a labelled `<section>`, decorative artwork, a visually hidden `h1` and supporting copy, contact and résumé links, a generated build timestamp, and particle behavior that is skipped when reduced motion is preferred.
- `src/app/layout/page` owns the single `<main id="main-content" tabindex="-1">` landmark and its router outlet. Routed content therefore renders between the header and footer.
- The `/` route lazy-loads `Home`, which currently composes the unchanged `Hero` followed by the temporary six-slide carousel shell. `/engineering`, `/ux-product`, `/accessibility`, `/ai`, `/creative`, and `/impact` lazy-load one shared `ProofPage` shell driven by static route data. Each route supplies its approved heading, browser title, and description metadata while retaining a clear path to a dedicated component when its content later diverges.
- `Carousel` owns the active index, automatic rotation, manual controls, accessibility state, and reduced-motion response. Six projected `CarouselSlide` templates keep slide content separate from mechanics so SCRUM-23 can place the Hero into slide one without rewriting the carousel.
- `PageMetadataStrategy` extends Angular's `TitleStrategy` to apply the active route's browser title and description metadata, including restoration of Home metadata after client-side navigation.
- The obsolete, never-imported `src/app/layout/header` and `src/app/layout/footer` placeholders have been removed. The implemented header and footer remain under `src/app/components`.
- `src/styles.scss` is a single global baseline with box sizing, base typography and colors, inherited form fonts, link treatment, and shared focus-visible outlines. `src/app/app.scss` contains the skip-link presentation.
- Component presentation remains colocated. `src/styles/layout` now provides a modern Sass module containing the shared `.layout-container` primitive, an `80rem` shell maximum custom property, and a fluid `1rem`–`2rem` inline-gutter custom property. Header and footer inner content use it while their landmarks remain full width; the hero remains full bleed.
- The build copies `public/` as static assets. `npm run build` first regenerates `src/app/generated/build-info.ts`.

## Architecture Decisions

`AGENTS.md` is authoritative for the full standing rules. The decisions most relevant to the current work are:

- Start with semantic HTML and accessibility architecture.
- Angular owns behavior and state; Sass/CSS owns presentation and responsive composition where practical.
- Do not add a UI/CSS framework without a demonstrated need.
- Use modern Sass modules with `@use` and `@forward` as shared Sass emerges.
- Keep component-specific SCSS colocated; put reusable layout primitives in shared Sass.
- The six homepage POV slides are six perspectives on one career and share structure and evidence.
- The approved POV information architecture is Engineering, UX & Product, Accessibility, AI & Innovation, Creative, and Impact. The site name is the Home link; LinkedIn is outside primary navigation.
- Jira is the project-management source of truth; GitHub is the engineering source of truth.
- `career-source/` is private. Never commit it or expose, copy, route, or bundle its raw contents through the client.

## Completed / Verified

- Angular bootstrap, router provider configuration, the coherent application shell, skip-link target, single main landmark, and routed hero composition are present in source.
- The root app test verifies the skip-link target, one header/main/footer, main focus target, routed hero placement inside main, and Page-before-Footer order. Header and footer creation specs remain in place.
- The hero source includes reduced-motion handling for particles, and global styles include visible focus treatment for links and buttons.
- The reusable Page routed-content boundary and shared layout container are implemented. Duplicate unused layout header/footer scaffolds are removed.
- `SCRUM-20` adds semantic primary navigation to the active Header with RouterLink/RouterLinkActive, accessible current-page state, keyboard-sized links, visible active treatment, and CSS-only responsive reflow.
- Header tests verify the Home/current-page behavior, approved link order and paths, named navigation landmark, and LinkedIn placement outside the nav.
- `SCRUM-21` configures all six approved proof-of-value routes. Their restrained shared shell renders one route-specific `h1` and temporary copy inside the existing Page-owned main landmark and shared layout container.
- Route tests verify every approved path and heading, one main landmark, Home Hero preservation, navigation/route alignment, active `aria-current`, and route-specific title and description metadata.
- `SCRUM-22` adds the six-slide carousel shell with an approximately five-second interval, sequential wrapping, Previous/Next/direct selection, and Pause/Play. Any manual selection leaves rotation paused until explicit Play.
- Reduced-motion preference prevents automatic rotation and disables Play while preserving Previous, Next, and direct selection. Inactive projected content uses the native `hidden` state, automatic changes use `aria-live="off"`, and manually controlled changes use polite updates without moving focus.
- Cloudflare's `wrangler.jsonc` serves `dist/djamespoer/browser` with `not_found_handling` set to `single-page-application`, so direct requests and browser refreshes on the six client routes fall back to the Angular entry point.
- `npm test -- --watch=false` passes all 4 test files and 23 tests.
- `npm run build` passes. The build emits separate lazy chunks for Home and the shared proof page and stays within configured budgets.

## Next Engineering Task

SCRUM-40 pivot contract migration and mocked Cloudflare build-list/adapter are approved. James authorized ONE authenticated read-only build-history diagnostic. New `scripts/deployment-history/cloudflare-build-history-diagnostic.mjs` is mock-tested and ready for his credential-bearing PowerShell session, using only the existing external token/account inputs. Codex made no live requests. The runner outputs counts, shape/validity checks, allowlisted vocabulary and fixed mismatch categories only; no credentials, IDs, SHAs, private fields or raw responses. Existing acquisition still decides whole-batch validity; diagnostic discovery replay makes no extra network reads. No filtering/semantics change, forensic correlation, logs or snapshot writes.

STOP after supplying the manual command; await James's sanitized findings and approval before any production snapshot generation. Mixed scope, actual pagination and per-attempt evidence must be reviewed rather than accepted by relaxing validation. Default generator CLI remains unconfigured and the public v2 GitHub asset remains untouched. Angular/Smart Grid, schema v3/freshness, atomic storage, legacy v2 and forensic research remain unchanged. SCRUM-39 is complete; SCRUM-23 remains pending. No deploy/configuration/credential changes, workflows, GitHub/Jira writes, routes, commit or push.

## Open Questions / Decisions Needed

No architectural or accessibility decision from `SCRUM-22` remains unresolved. The six slide labels and proof-page text are intentionally temporary; substantive content and career evidence remain future product work.

## Verification

Sass remediation Chunk 1: five Sass API tests, 43 focused Angular tests (four files), and the complete 132-test Angular suite (ten files) passed. Production build passed with no budget warnings: 266.12 kB initial / 74.66 kB estimated transfer. Prettier and whitespace checks passed. Fresh production CSS was inspected: global 1,262 bytes + embedded component 8,434 bytes = 9,696 bytes versus the accepted 9,734-byte baseline. Combined gzip comparison is 2,371 versus 2,311 bytes; this is not a network-transfer measurement. Sass source is 19 files / 716 lines / 12,067 bytes versus 13 / 652 / 10,547. All four width queries and the separate reduced-motion query remain. The build regenerated only the build-info timestamp as incidental output. No browser visual verification, Lighthouse run, provider request, snapshot refresh, commit or push occurred.

Latest diagnostic verification: 11 new mocked diagnostic tests and 161 total focused Node tests passed. Prettier/whitespace checks passed. No live provider request, snapshot generation, Angular test suite or production build ran. Real-account diagnostic findings are pending James's manual run.

Latest SCRUM-40 mocked build-acquisition verification: 49 new Node tests and 150 total focused Node tests passed, covering the shared reader, retained forensic research and snapshot preservation. Prettier/whitespace checks passed. No Angular tests or production build were needed/run because Angular and neutral contracts are unchanged; no live provider access or snapshot refresh.

Latest SCRUM-40 pipeline-pivot verification: focused Angular tests passed 88/88 across five files; focused Node storage plus retained forensic tests passed 101/101. Prettier and whitespace checks passed. Initial iteration failures (sandbox filesystem access, two stale expectations and TypeScript edit errors) were resolved before the passing run. No full Angular suite, production build, browser audit or live request was run. No commit/push or public snapshot refresh.

Latest verification for `SCRUM-22`: the focused carousel/Home run passed 2 test files and 20 tests; `npm test -- --watch=false` passed all 4 test files and 23 tests; `npm run build` completed successfully with lazy Home and proof-page chunks and no budget warnings. The local development server also compiled successfully. Prettier and `git diff --check` pass. The prebuild temporarily changed `BUILD_TIME` from `2026-10-04T22:50:56.705Z` to `2026-10-05T19:10:13.067Z`; the tracked value was restored so generated timestamp churn is not part of the implementation diff. No browser, axe, or visual audit was available in the session.

## SCRUM-39 — Approved Implementation

- Added standalone `SmartGrid<T>` under `src/app/components/smart-grid`, with colocated native-table template/SCSS, typed text or consumer-template columns, stable row identity, controlled client/external pagination, loading/error/empty messaging, and consumer documentation. No new dependencies or route integration.
- Consumers own data acquisition, domain meaning, business rules, cell actions/presentation, and committed pagination. Grid owns generic rendering, client slicing, pager intents, native semantics, status announcements, and focus recovery. No deployment-history behavior, sorting, filtering, selection, editing, or virtualization.
- Synthetic book and sensor-reading consumers demonstrate generic rendering and consumer actions. Nine permanent tests cover pagination boundaries, page sizes, shrinking/empty data, external pages, loading/errors, stable keys, multiple instances, validation, and removed-action focus recovery.
- Verification: focused tests passed 9/9; full suite passed 32/32 in five files; production build passed with no budget warnings (242.21 kB initial). A temporary strict TypeScript/Angular template compilation passed; an intentional invalid cell field correctly failed with TS2339. Repository compiler settings remain unchanged.
- Temporary axe-core 4.10.3 WCAG DOM audits passed for populated, paginated, empty, loading, and error states. Color contrast was excluded because the test environment is jsdom; no real-browser, screen-reader, visual, zoom/reflow, or contrast audit was performed. Temporary audit source/test and type-check files were removed; no packages installed or servers started.
- Initial launcher attempts were blocked by PowerShell script policy; `.cmd` launchers resolved it. Sandboxed Angular compilation failed on workspace parent-directory access; approved execution outside the sandbox passed. One initial test assertion failed on caption whitespace and was corrected to compare trimmed text.
- Prettier and `git diff --check` passed. Generated build timestamp was restored to its prebuild tracked value.

## SCRUM-40 — Chunk 1 Consumer Foundation

- Added `DeploymentHistory` and a readonly `DeploymentHistoryRow` model under `src/app/components/deployment-history`. Rows contain stable attempt ID, change summary, timezone-qualified attempt timestamp, revision, environment, and result. Consumer-owned columns present Change (row header), Attempted (UTC), Environment, Result, and Revision.
- Three explicitly labelled development samples exercise client pagination (initially two rows per page). They are illustrative, not actual deployment history. The component is not imported into any route or carousel. No external data, automation, evidence collection, dependencies, or Smart Grid changes were introduced.
- Consumer signals commit Smart Grid page requests; the complete collection is passed unchanged to the grid. Attempt IDs remain stable across status/revision changes and reordering. Deployment labels and UTC formatting remain in the consumer.
- Focused verification: `npm.cmd test -- --watch=false --include=src/app/components/deployment-history/deployment-history.spec.ts` passed 4/4 tests in one file. Prettier and tracked/new-file diff checks passed. No full suite, production build, browser, or accessibility audit was run for this chunk. No blocking Smart Grid defect was discovered.
- James reviewed and approved Chunk 1, then authorized Chunk 2's provider-neutral boundary and state handling without external service integration.

## SCRUM-40 — Chunk 2 Data Boundary and States

- Added a provider-neutral six-string-field input contract, transport-independent loading/error/ready source state, and pure runtime normalization from `unknown` to the unchanged deployment row model. No provider, HTTP, or network code.
- Validation requires nonempty fields, supported environment/status values, stable unique IDs, and valid timezone-qualified ISO timestamps. Valid timestamps normalize to UTC; summary/revision whitespace is trimmed. Invalid/incomplete records or duplicate IDs reject the entire batch with indexed field diagnostics and no partial rows or manufactured facts. Empty arrays remain valid.
- Consumer signal inputs/computed state map loading, source failure, validation failure, empty, and populated history into Smart Grid's existing contract. Public errors are fixed messages; raw error/record details are not displayed. Columns, UTC presentation, identity, and controlled client pagination are preserved; Smart Grid is unchanged.
- Illustrative fixtures remain separate. The component no longer imports them; a local supplier/test explicitly passes them and enables `sampleData` for the disclaimer/caption. Default component state is loading. No route/carousel integration or real-service adapter exists.
- Focused verification: `npm.cmd test -- --watch=false --include=src/app/components/deployment-history/*.spec.ts` passed 25/25 tests in two files. Prettier and tracked/new-file diff checks passed. No full suite, production build, browser, or accessibility audit was run. No blocking architectural issue or Smart Grid limitation was discovered.
- James reviewed and approved Chunk 2, then authorized Chunk 3 using GitHub response shapes and test fixtures only, without live acquisition.

## SCRUM-40 — Chunk 3 GitHub Source-Shape Adapter

- Added a pure typed adapter under `deployment-history/adapters` for GitHub deployments joined with complete deployment-status histories. Official documentation was read; no live API/resource data was requested. Local inspection found no `.github` workflow directory; actual deployment-record availability remains unknown.
- README documents source choice versus workflow runs and exact mapping: opaque deployment node identity, required description, full revision, first recorded in-progress transition timestamp, inherited explicit environment, and latest reported outcome. No request-creation timestamp is substituted for execution-start evidence.
- Only exact production/preview environments and success/failure/error/in-progress outcomes are supported. Missing start evidence/descriptions, current queued/pending/inactive/unknown states, ambiguous same-second updates, or malformed input reject the batch. No missing facts are inferred. Complete history and public description suitability remain supplier responsibilities.
- Adapter output passes through the existing all-or-nothing normalization boundary. Neutral raw/row/result contracts, consumer presentation, pagination, and Smart Grid are unchanged. Fixtures remain test-only. No network/authentication code, dependencies, UI integration, or automation was added.
- Focused verification: initial adapter run passed 19/19; final deployment-history run (`npm.cmd test -- --watch=false --include=src/app/components/deployment-history/**/*.spec.ts`) passed 45/45 across three files, including 20 adapter tests. Prettier and tracked/new-file diff checks passed. No full suite, production build, browser, or accessibility audit was run.
- James reviewed and approved Chunk 3, then authorized Chunk 4 architecture research only. No commit or push was made.

## SCRUM-40 — Chunk 4 Live-Data Architecture Research

- Anonymous public GitHub checks on October 5, 2026 (America/New_York) returned HTTP 200: public repository, zero deployments, zero Actions runs, and available commit metadata. Deployment/run responses had no next-page link. No child status/job resources could be inspected without IDs. Commits do not establish deployment events or outcomes; current usable GitHub deployment history is absent, not proof that the site was never deployed.
- README compares deployment/status, run/job/attempt, and commit evidence; maps direct versus combined/unavailable facts; and documents all four acquisition options. Official GitHub documentation is cited. No production acquisition code, disposable script files, model, Smart Grid, or presentation changes.
- Proposed decision: generate sanitized static JSON outside Angular and deploy it as a same-origin asset, with complete provider pagination, existing adapter/normalizer validation, neutral freshness metadata, and durable last-good fallback. Prefer deployed artifacts over periodic Git commits. Runtime edge acquisition is deferred unless faster freshness justifies infrastructure.
- Proposed policy: daily and post-completion refresh; stale after 24 hours; five-minute asset revalidation. Keep last-good rows on refresh failure with original checked time; future stale messaging belongs outside Smart Grid error handling. No valid snapshot means error; verified zero records means empty. Anonymous public reads suffice initially (60 requests/hour/IP); future credentials, if needed, belong only in protected acquisition infrastructure.
- Current gaps: actual deployment recording is absent; descriptions/start transitions are optional; queued/inactive states and unrecognized targets are unsupported; no workflow-to-deployment correlation is established. No facts may be inferred from commits or workflow success. These gaps must be resolved before claiming useful populated history.
- Proposed Chunk 5, subject to approval: standalone anonymous read-only snapshot generator, complete pagination/rate-aware retries and caching, adapter/normalizer reuse, sanitized envelope, atomic output/durable fallback, and fixture tests. Do not add scheduling, credentials, deployment recording, UI integration, or stale presentation without separate authorization.
- Verification: documentation Prettier and tracked/new-file diff checks passed. No tests/build/server ran because this was documentation/research only. No credentials were created/requested; no commit or push.

## SCRUM-40 — Chunk 5 Snapshot Generator Foundation

- James approved Chunk 4 architecture/research and authorized only the minimal generator foundation. Standalone Node 24 scripts under `scripts/deployment-history` acquire anonymous deployments/status histories and reuse the unchanged GitHub adapter and normalizer via a scoped loader using the existing TypeScript dependency. No commits are acquired or substituted for deployments.
- Manual command: `node scripts/generate-deployment-history.mjs`. Sanitized output is `public/data/deployment-history.json`, with version 1, checked/generated UTC timestamps, refresh status `ok`, and provider-neutral rows only. No provider payloads, credentials, or error details are written to public assets. Angular consumer/Smart Grid are unchanged and do not load the snapshot yet.
- Complete sequential pagination, repository/resource URL guards, loop/page safety bounds, and request timeout are included. Acquisition/validation finishes before a complete sanitized temporary file is exclusively created beside the target and atomically renamed. Ordinary failures clean temporary files and preserve the destination. No crash/power-loss durability or long-term fallback retention is claimed.
- Focused verification: final `node --test scripts/deployment-history/snapshot.test.mjs` passed 9/9 mocked-acquisition/filesystem tests. Optional anonymous live CLI run succeeded with zero deployment rows, checked at `2026-10-06T03:31:58.617Z` (October 5 in America/New_York), and left the verified-empty asset for review. Prettier and tracked/new-file diff checks passed. No full Angular suite/build/browser audit was run.
- An initial loader smoke check failed because static imports preceded hook registration; dynamic loading after registration corrected it before the passing tests. No source mapping rules were duplicated or changed.
- Deferred: retries/backoff, conditional requests, durable last-good policy beyond file preservation, scheduling/triggers/Actions, authentication, deployment instrumentation, frontend loading/stale messaging, UI integration, and evidence collection. Proposed Chunk 6 is explicit last-good retention and neutral refresh-failure metadata/recovery tests, subject to approval. No commit or push.

## SCRUM-40 — Chunk 6 Snapshot Preservation and Recovery

- James approved Chunk 5 and authorized storage hardening only. Added exact serialized-envelope/normalized-row validation before staging, scoped orphan recovery, and generator-only last-known-good availability reporting. Existing acquisition-before-write and same-directory rename are retained; successful rename is the commit point with no fallible cleanup after it.
- Acquisition, malformed provider, adapter/normalizer, envelope, and replacement failures preserve the existing destination bytes/timestamps. Missing/invalid prior files are distinguished from verified snapshots without rewriting any public metadata. Populated and verified-empty successful refreshes both replace prior history.
- Startup recovery removes only regular sibling files matching the destination-specific UUID temp convention (plus legacy Chunk 5 names for the actual asset). Orphans are discarded, never promoted. Unrelated files, directories, and symlinks remain. One generator at a time is required; no locks or coordination added.
- Focused verification: `node --test scripts/deployment-history/snapshot.test.mjs` passed 16/16; Prettier and tracked/new-file diff checks passed. No live refresh, Angular tests/build, or browser audit ran. The public snapshot, frontend contract/presentation, and Smart Grid are unchanged.
- Remaining limits: no fsync/power-loss durability, disk-corruption recovery, backup archive, concurrent writers/asset packaging, or guaranteed cleanup when filesystem permissions/storage fail. No retries/caching/scheduling/authentication or public failure metadata added.
- Proposed Chunk 7, subject to approval: provider-neutral same-origin snapshot loader with schema validation and focused loading/error/empty/populated tests; defer stale UI and route/carousel integration. No commit or push.

## SCRUM-40 — Chunk 7 Angular Snapshot Loading

- James approved Chunk 6 and authorized the Angular loading boundary only. Added `DeploymentHistoryLoader`, a root injectable cold HttpClient/RxJS observable requesting only the same-origin sanitized asset. App configuration registers `provideHttpClient` from existing Angular common; no new dependencies or automatic subscription.
- Extracted the exact snapshot-envelope validation into shared pure `deployment-history-snapshot.ts`; generator serialization now reuses it through the scoped Node loader. Existing neutral row rules are reused, not duplicated. Version 1, canonical UTC timestamps/order, `ok` refresh status, strict allowlisted shape, and already-normalized rows are required; invalid snapshots are rejected as a whole.
- Exposes loading; error with load/invalid-snapshot reason; or ready with typed neutral records and separate unchanged freshness metadata. Zero records is verified-empty ready. State is structurally compatible with the existing consumer source. HTTP/network failure is distinct from invalid JSON/envelope/rows; no raw response/error details reach state.
- Loader/validator do not import GitHub adapter code or provider contracts. No frontend composition, route/carousel integration, stale/failure UI, credentials, polling, retries, acquisition automation, or Smart Grid changes. Public snapshot unchanged.
- Focused verification: loader/boundary/consumer Angular run passed 45/45 tests across three files (20 loader cases); generator/storage Node run passed 16/16. Prettier and tracked/new-file diff checks passed. No live calls/server, full suite, production build, or browser audit ran.
- No blocking contract issue discovered. Canonical UTC/millisecond formatting and refresh status `ok` preserve the existing generated schema. Proposed Chunk 8: minimal loader-to-consumer composition and focused state/cancellation tests, with placement and stale messaging requiring separate authorization. No commit or push.

## SCRUM-40 — Chunk 8 Loader/Consumer Composition

- James approved Chunk 7. DeploymentHistory now injects the existing provider-neutral loader and subscribes once through `toSignal` with initial loading state and automatic DestroyRef-context cleanup. No new service/store/wrapper; source is no longer an external component input.
- Computed state passes validated records directly to Smart Grid, with normal empty handling for verified zero rows. Load failure maps to the existing safe load error; invalid snapshot maps to a safe verification error. Validation remains in the loader; no duplicate row rules, raw payloads, or validation diagnostics are presented.
- Separate freshness computed value retains original checked/generated times and refresh status when ready, otherwise null. No freshness/stale/failure metadata UI. Columns, stable identity, UTC formatting, and controlled pagination are preserved.
- Runtime has no sample dataset import/fallback. Existing presentation tests explicitly replace the loader with typed normalized fixtures. No route/carousel imports the component; no application navigation starts acquisition yet. Provider adapter/acquisition are absent from the consumer/loader runtime graph; no Smart Grid changes.
- Focused verification: consumer/composition/loader Angular run passed 35/35 tests across three files, including eight new mocked-HTTP composition cases. Destruction cancels an outstanding request. Prettier and tracked/new-file diff checks passed. No live calls/server, full suite, production build, or browser audit.
- No blocking architectural problem discovered. James reviewed and approved Chunk 8, then directed Chunk 9 to production deployment instrumentation instead of UI placement. No commit or push.

## SCRUM-40 — Chunk 9 Production Lifecycle Compatibility Blocker

- James verified Cloudflare application `djamespoer-com`, connected to `mentalnote74/djamespoer.com`, production branch `main`, root `/`, build `npm run build`, deploy `npx wrangler deploy`. Cloudflare owns the automatic pipeline: Initializing → Cloning → Installing → Building → Deploying. Production success requires successful actual deployment for the exact revision, not push/build completion. GitHub Actions does not currently orchestrate it.
- James observed `b4384a5` fail during Installing, before Building/Deploying; the prior successful production version remained active. The installer cause is unknown and was not inferred. Anonymous public GitHub inspection independently found check `112089789952`, name `Workers Builds: djamespoer-com`, app `cloudflare-workers-and-pages`, full SHA `b4384a51d34fbc1a443e3ce727582f40478340e2`, completed/failure, build UUID `c030dba1-047c-47c5-b7b6-e9e263c6a246`. Its start/completion timestamps were both `2026-10-06T03:13:58Z`; its summary had build/project links, no stage evidence. No raw payload was saved to public assets.
- Concrete blocker: completion-only GitHub Deployment statuses cannot pass the existing adapter, which requires a genuine first `in_progress` status for the attempt timestamp. Pipeline/check start is not Deploying-stage start; emitting a retrospective start after completion would invent timing. The observed Installing failure cannot establish an attempted deployment. Cloudflare's documented build event subscriptions likewise describe build-level events, not a Deploying-stage transition. Stop before changing the adapter/neutral contract or implementing misleading instrumentation.
- Review decision needed: authorize a reliable deploy-stage hook/bridge or a change in deployment orchestration that directly observes Wrangler invocation/result, including secure GitHub write authority. Do not move production into Actions, add a bridge, request credentials, or relax timestamp rules without direction. GitHub deployment/status writing requires `deployments: write`; any additional check/content permissions depend on the selected implementation. No permissions/workflow/token changes were made.
- Focused verification: existing adapter tests passed 20/20, including rejection of success-only history without start evidence. Prettier and diff whitespace checks passed. The first sandboxed public read failed to connect; approved anonymous read succeeded. No production build/deployment, fake records, snapshot refresh, application changes, commit, or push. Complete Chunk 9 before defining Chunk 10 implementation; real lifecycle verification remains for the next actual deployment.

## SCRUM-40: Chunk 9B Timestamp-Contract Migration

- James approved 9A and authorized this migration only. Neutral rows/raw input require statusRecordedAt and optionally contain evidenced canonical UTC startedAt/completedAt. In-progress completion, malformed optional dates and reversed chronology reject the whole batch. Unknown lifecycle dates stay absent; no substitution.
- GitHub adapter accepts terminal-only deployments and maps latest created_at only to statusRecordedAt. Existing projection establishes no actual lifecycle timing, so both optional dates remain omitted. Equal-second ambiguity rejection is preserved. Installing failures remain ineligible; no checks/commits become deployments.
- Generator/shared validator now use schema 2 and strict required/optional row allowlists. V1 is rejected. Verified-empty asset changed only schema number; both freshness dates remain 2026-10-06T03:31:58.617Z, refreshStatus ok, rows empty. No acquisition/new verification occurred.
- Consumer Lifecycle (UTC) explicitly labels Completed, Started or Result recorded. Other presentation, Smart Grid, HTTP/lifecycle behavior, controlled pagination, Cloudflare configuration and UI placement remain unchanged. Fictional fixtures stay isolated.
- Focused verification: Angular deployment-history run passed 88/88 across five files; Node generator/storage passed 17/17. Prettier/diff checks passed. Initial tests caught sorted-key expectations and undefined omitted by JSON serialization; corrected test expectations/fixtures. No full suite, production build, browser audit, live instrumentation, automation, credentials, commit or push.
- James approved Chunk 9B. Resume Chunk 9 with completion-evidence bridge design preserving Cloudflare ownership, exact revision/attempt correlation, actual production outcome and secure minimal write authority. No deployment orchestration migration is authorized.

## SCRUM-40: Chunk 9C Completion-Evidence Bridge Design

- Documentation only, using current official Cloudflare/GitHub docs; no authenticated account queries or new production code. Prefer Actions as observer of Cloudflare check completion, with manual recovery; preserve Cloudflare build/deploy ownership. Check conclusion is a trigger, never activation proof.
- Verification chain: fixed production Worker deployment UUID with one 100-percent version -> Cloudflare version-to-build lookup -> exact external build UUID and full checked SHA, plus main/repository/production-trigger verification. Missing/ambiguous evidence fails closed. Deployment UUID deduplicates successful activations; GitHub node_id stays neutral row ID. Historical superseded activations are not described as currently active.
- Record only verified successes initially. API build failure does not prove Deploying began; Installing/build failures remain outside history. Genuine attempt failures need additional stage evidence. GitHub status creation supplies statusRecordedAt; optional lifecycle dates remain absent. No build/check/upload/record-creation time becomes completion time.
- Proposed credentials: read-only Cloudflare user-scoped token in Actions secrets (Workers CI Read, Workers Scripts Read), least supported account/Worker scope; GITHUB_TOKEN deployments write, checks read and contents read only for trusted script loading. No write/deploy Cloudflare authority, personal GitHub token, new hosted service or credentials created/requested. Account endpoint behavior/optional metadata availability remain unverified; validate scopes before activation.
- README compares event subscriptions/Queue consumer, check/API observer, manual reconciliation, polling and deploy wrapper; documents races, partial writes, deduplication and check_run trigger suppression. No guaranteed failure coverage/exactly-once delivery/completeness claimed. No refresh automation.
- Recommended Chunk 9D: deterministic mocked-evidence verifier foundation only, no workflow or GitHub writes. Test full join, pre-deploy exclusions, missing/ambiguous metadata, supersession and timestamp/private-field safety; review before authorizing live observer/recording.
- Documentation formatting and diff checks passed. No tests/build, live deployment, workflow, Worker, webhook, token, GitHub deployment record, instrumentation, snapshot refresh, commit or push. Await James's approval.

## SCRUM-40: Chunk 9D Mocked Cloudflare Verifier

- Added isolated scripts/deployment-history/cloudflare-activation.mjs and fictional mocked Node tests; no Angular/neutral/snapshot imports or behavior changes. Injected GET reader owns future runtime authentication; no fetch default, CLI, logging, credentials, writes or live requests.
- Requires production deployment UUID -> single 100-percent version -> singleton version-to-build API correlation -> exact build UUID/context/full SHA, with validated complete pagination, deterministic duplicate/correlation handling and deployment re-read. Explicit deployment selection supports historical/repeated activations; no current-production claim.
- Sanitized result is verified-activation with deployment/version/build IDs, full revision and production target; otherwise only ineligible-pipeline or unverifiable outcome. No private fields or lifecycle/status timestamps escape. Whole evidence chain fails closed.
- Known pre-deployment failure can be classified only with independently trusted, matching operator/lifecycle evidence supplied separately. Cloudflare's aggregate failure response does not identify Installing/Building; no invented API stage field, hardcoded real revision or generic failure-to-deployment conversion. Automatic observer must not accept stage attestation from untrusted events.
- Focused verification: Node verifier tests passed 22/22; Prettier and tracked/new-file whitespace checks passed. Current official API shape review confirmed optional version/build and deployment pagination fields; map keys are not assumed. Optional/missing account response metadata and retention may yield unverifiable. No live Cloudflare requests, Angular suite/build, workflows, Workers, GitHub writes, tokens, snapshot refresh, commit or push.
- Await approval. Recommended 9E: mocked read-only HTTP/check-input runtime boundary with pinned origin, external secret injection, timeouts/redirect refusal and safe errors; validate redacted real response compatibility before separately authorizing live observation or GitHub recording. SCRUM-23 remains pending.

## SCRUM-40: Chunk 9E Read-only Transport/Input Boundary

- James approved 9D. Added cloudflare-reader.mjs, cloudflare-check-input.mjs and mocked cloudflare-boundary.test.mjs under scripts/deployment-history. Existing verifier, schema v2, snapshot code, Angular, Smart Grid and Cloudflare configuration remain unchanged.
- Reader internally reconstructs allowlisted GET-only Cloudflare paths for the configured account/fixed Worker and pinned API origin. External runtime credential getter is checked only on execution; no embedded/stored/logged secret. At-most-15-second aborting deadline covers credential/fetch/body; redirects/non-2xx/malformed bodies/shapes fail safely without causes/private details. Post-read text size cap is not a streaming memory guarantee.
- Provider projections contain only verifier-required IDs/context/traffic and page counts, stripping headers/configuration/environment variables/emails/URLs/timestamps and opaque map keys. Pagination is numeric/bounded; unchanged verifier rejects incomplete/changed pages. No provider next URLs are followed.
- Check parser validates completed event/status, repository ID/name, trusted expected app ID/slug, exact check name, check ID, full SHA and external build UUID. Sanitized input contains no conclusion/output/URL, and is never activation proof. Parsing is not webhook authentication; pin real app identity/re-fetch trusted check during separately approved live verification.
- Focused verification: 46/46 Node tests across boundary/verifier files (24 new boundary tests); Prettier and tracked/new-file whitespace checks passed. All fetches mocked. No live Cloudflare requests, full Angular suite/build, credentials/tokens/permission changes, workflows, GitHub writes, deployment, refresh automation, commit or push.
- No contract mismatch established. Optional Cloudflare pagination/context and observed external build-ID shape fail closed if unavailable; real-account compatibility remains unverified. Recommended 9F: explicit read-only diagnostic runner using external configuration/secret and trusted check input, first least-privilege/app-ID validation then one identified activation; only sanitized output, no writes/workflows/deployments/snapshot refresh. Await James's approval; SCRUM-23 pending.

## SCRUM-40: Chunk 9F Credential Prerequisite

- James approved 9E and authorized one authenticated read-only diagnostic session. Presence-only checks found CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID absent from the active process. Per the explicit credential stop instruction, no runner was added and no live Cloudflare request occurred; account evidence, pagination and check/build correlation remain unverified.
- Required external setup: a separate user API token with Workers CI Read and Workers Scripts Read, restricted to the relevant account (and Worker where supported), configured through Cloudflare profile API Tokens. Do not alter the production build token, grant write permissions, paste secrets into chat, or save them in repository files. Supply the token through a process-only environment variable using hidden local input; supply account and trusted Worker/trigger/candidate identifiers separately.
- Existing 9D/9E focused Node tests passed 46/46. Documentation formatting/whitespace checks are recorded after this update. No Angular suite/build, deployment, GitHub writes/workflow, snapshot refresh, credential creation, commit or push. Resume this same chunk before defining 9G.

## SCRUM-40: Chunk 9F Diagnostic Runner

- James reports his external PowerShell session now contains the account ID and separate user-scoped token with Workers Builds Configuration Read / Workers Scripts Read. Implemented cloudflare-diagnostic.mjs and six mocked tests using the unchanged hardened reader/verifier. No credential/account value was displayed, persisted, or inspected by tooling; runtime use is confined to the diagnostic boundary.
- Ran 9D/9E plus initial runner tests before the attempted session: 51/51 passed. Invoked the diagnostic once; it returned runtime-credential-or-account-unavailable with empty observations and unverifiable, before any request. Tool-launched Node did not inherit all required input. This is not an API permission denial or account evidence finding. No live session has occurred; do not recreate/broaden the token or claim real correlation/pagination/check verification.
- Runner is GET-only and prints fixed reason/resource categories, HTTP status and shape booleans, plus the existing verifier's sanitized result. Explicit deployment UUID and independently trusted Worker tag/production trigger are needed for full verification; no current-deployment list-order assumption or self-attested production context. Generic failed build/check evidence never establishes Installing-stage failure. No timestamps manufactured, raw responses stored, retries or writes.
- After adding full mocked composition/private-field/known-failed-candidate coverage, focused Node tests passed 52/52 (22 verifier, 24 boundary, six diagnostic). Prettier/whitespace checks passed. No Angular suite/build, live Cloudflare request, permission change, deployment, GitHub writes/workflow, snapshot refresh, commit or push.
- Resume 9F after environment inheritance is corrected and trusted Worker/production trigger configuration is available. 9G remains undefined pending actual evidence. SCRUM-39 complete; SCRUM-23 pending.

## SCRUM-40: Chunk 9F API Deployment Discovery

- James confirmed deployment UUID is absent from the UI. Removed manual CLOUDFLARE_DEPLOYMENT_ID consumption; UUIDs now come only from complete bounded/stable API enumeration. Rejects unsupported traffic, conflicting duplicates, missing correlation and ambiguous activations; no first/newest selection or current-production claim. Existing reader/verifier unchanged; sanitized projections cached in memory only.
- Remaining inputs: CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_WORKER_TAG and CLOUDFLARE_TRIGGER_ID. Documented Worker-list/trigger-list GET endpoints could independently discover the latter two but are not in the approved reader allowlist. No new endpoint added; candidate metadata cannot self-establish trusted target identity. Consider a separate minimal discovery extension rather than manual UI guessing.
- Focused verifier/boundary/diagnostic tests passed 54/54; Prettier/whitespace checks passed. Initial documentation edit encountered a Windows default-encoding error before writing; corrected with explicit UTF-8. No live requests, Angular/build, credential inspection, deployment/configuration change, workflows, GitHub writes, snapshot refresh, commit or push. SCRUM-23 pending.

## SCRUM-40: Chunk 9F Independent Target Discovery

- Approved deployment discovery followed by independent Worker/trigger discovery. Reader adds only the documented Worker-list and Worker-trigger-list GET endpoints; projects minimal identity/context, strips private data, retains pinned origin/auth/timeouts/redirect refusal. Diagnostic no longer consumes manual deployment ID, Worker tag or trigger ID. Runtime prerequisites only token/account; neither value inspected/printed/persisted.
- Require one exact Worker/tag and one active production trigger matching tag, GitHub repository, main-only branch inclusion, no exclusion, root and build/deploy commands. Candidate build cannot self-establish context. Complete-array endpoint contracts are accepted; supplied pagination metadata must explicitly prove a complete single page, otherwise stop. No undocumented pagination queries/targets. Existing activation verifier remains unchanged.
- Focused Node tests passed 73/73 (22 verifier, 24 boundary, 27 diagnostic); formatting/whitespace checks passed. Initial test run caught an observation-index assumption after discovery was added; adjusted to resource-based lookup. Real token access/API behavior still unverified. API permission names are Workers CI Read and Workers Scripts Read; dashboard Builds Configuration Read equivalence is expected but remains unverified. Stop on permission denial; never broaden automatically.
- No live access, Angular/build, deploy/configuration change, workflow, GitHub write, snapshot refresh, commit or push. Await James approval for manual read-only diagnostic in the credential-bearing PowerShell process. SCRUM-39 complete; SCRUM-23 pending.

## SCRUM-40: Chunk 9F First Manual Read / Diagnostic Blind Spot

- James reports the first authenticated manual read completed: Worker/trigger/deployment/version-build/build resources returned HTTP 200 with successful envelopes; expected deployment pagination/map shapes present. Existing Builds Configuration Read / Scripts Read token sufficient for exercised resources; no broader permission request. Final evidence-not-established / unverifiable cannot identify the exact predicate because prior reporting collapsed verifier branches. No second live request occurred here.
- Code path establishes independent discovery, complete initial deployment enumeration/traffic validation and selected singleton build UUID/full-SHA extraction passed before an activation verifier candidate returned unverifiable. Exact failed predicate remains unknown; do not infer a missing field, mismatch, generic lifecycle failure or ambiguity from HTTP 200 alone. Smart Grid failed SHA was not recorded as successful; its separate check may have been bypassed by earlier fail-closed return.
- Added optional value-free onDiagnostic observer at existing verifier predicates and runner observations. Semantic result contract and all evidence decisions unchanged; callback failures ignored. Categories distinguish build/context/revision/identity, traffic/pagination/correlation, no matches/ambiguity, confirming reread and safe read/shape failure. No underlying values, private/raw data or timestamps emitted.
- Focused tests passed 87/87 (36 verifier, 24 boundary, 27 diagnostic), with equivalence/privacy/observer isolation coverage. Formatting/whitespace checks passed. No Angular/build, live request, credential inspection, deployment/config change, workflow, GitHub write, snapshot refresh, commit or push. Await approval for second manual command: node scripts/deployment-history/cloudflare-diagnostic.mjs. SCRUM-23 pending.

## SCRUM-40: Chunk 9F Second Read Identity Audit

- James reports second manual read: all attempted endpoints HTTP 200; repeated build-uuid-not-matching-candidate then version-build-correlation-missing-or-ambiguous, final unverifiable. No further live read occurred. Failed Smart Grid SHA was not inferred/recorded as a success; permissions remain unchanged.
- Audit: candidate buildId is copied from the selected version lookup map VALUE build_uuid; compared against VALUE build_uuid for each enumerated historical version. Both are documented Cloudflare build-record UUIDs. Check external_id, opaque map keys, trigger UUID, deployment UUID and version UUID are not operands in this activation comparison. Nonmatching historical build messages are informational continue branches, not immediate rejection.
- Terminal predicate is singleton map cardinality/object/UUID validity on a later version query. Reader already projects object build values, so zero/multiple map values or invalid UUID format remain possible; exact cause cannot be inferred. Missing historical provenance is plausible, not established. Not a pagination/deduplication rejection, and no cross-domain identity bug established. Strict all-history scan can stop on unrelated unavailable provenance before candidate match/reread. Do not relax that approved behavior mechanically.
- Fixtures already use distinct trigger/build/deployment/version IDs and opaque keys. Default fixture maps multiple synthetic versions to the same build, while focused cases cover different historical builds, empty/multiple maps and wrong UUIDs separately. Proposed audit improvement: combined mixed-history fixture with one valid candidate, unrelated distinct builds and later empty/ambiguous provenance, plus separate sanitized cardinality/UUID categories. No verifier/fixture correction is documentation-proven; production code/tests unchanged in this analysis pass. Documentation formatting/whitespace checked; no unit tests rerun.
- Review next: authorize finer terminal diagnostics and mixed-history tests before another manual read. Documentation supports version-to-build correlation where returned, not universal retained provenance for every historical version. Exact known production chain remains unverified. No deploy/configuration/workflow/GitHub/snapshot/Angular/grid/schema changes, credential inspection, commit or push.

## SCRUM-40: Chunk 9F Correlation Cardinality Diagnostics

- Approved identity analysis; split existing singleton-map failure into version-build-correlation-empty, version-build-correlation-multiple and version-build-correlation-invalid-build-uuid. Outcomes remain unverifiable and stop at the same predicate. No skip/continue or evidence-rule change; existing observer forwards the new categories.
- Three synthetic mixed-history cases each contain two unrelated valid builds, one unavailable/ambiguous/malformed version provenance record, and a later exact candidate. Each emits two nonmatching-build notices then its precise terminal category; asserts later version and confirming deployment are never read. Existing explicit deployment selection independently verifies the later candidate, proving sufficient candidate evidence exists but the unscoped history scan never reaches it.
- Focused Node tests passed 90/90 (39 verifier, 24 boundary, 27 diagnostic). Formatting/whitespace checks passed. No live requests, Angular/build, credential inspection, schema/grid/config/workflow/GitHub/snapshot/deployment changes, commit or push.
- Analysis: continuing for diagnostic collection while retaining unverifiable could be safe; treating unknown provenance as unrelated and returning verified would violate current global ambiguity/completeness rules. Unknown history might be another activation of the candidate. Separately scoped deployment verification already exists, but changing the diagnostic's selection/result scope requires approval. Await approval before final manual read with the same command; only token/account inputs.

## SCRUM-40 simplified path verification

Schema-v4 public rows and snapshots, active Node acquisition/CLI/diagnostic and affected Angular fixtures are migrated. Smart Grid and Angular transport/lifecycle remain unchanged. Public legacy-v2 asset is unchanged. Focused verification: 87 Angular tests in five files and 136 mocked Node tests passed; Prettier and whitespace checks passed. The initial sandboxed Angular run was blocked by filesystem access; the authorized rerun compiled successfully. Updated obsolete synthetic revisions and a mock helper import caught during iteration. No commit/push, deployment, account change, full Angular suite or production build.

## SCRUM-40 real snapshot / final pre-commit verification

James approved the real schema-v4 public snapshot inspection: 19 rows (14 succeeded, four failed, one terminated), 14 deployed, 18 short revisions, one omitted revision, 16 summaries and two repeated short-revision groups with distinct sanitized attempt identities. Snapshot generated externally at 2026-10-06T16:08:56.989Z. Its SHA-256 remains 5540eb32ceae93f2f73fae6e1a5c4fc1999f63cf46ef29e4994ac043eaa85793 and v4 validation passes.

Corrected only the obsolete storage-test dependency on the production asset: legacy-v2 rejection now uses an isolated inline fixture. Complete verification passed: 119 Angular tests in ten files, 136 Node tests, production build (261.54 kB initial / 73.36 kB estimated transfer; no budget warnings), Prettier and whitespace checks. Build-info timestamp is generated churn retained for James's commit-boundary decision. No Cloudflare requests, snapshot regeneration, cleanup of research, Jira changes, commit, push or deployment. Await approval of commit contents; SCRUM-40 remains current and unplaced in routes/carousel; SCRUM-23 pending.

## SCRUM-40 visible integration (awaiting review)

James reports production commit 7048cf6 deployed successfully and authorized replacing the Hero's existing Last updated timestamp in place. Hero now imports/renders DeploymentHistory exactly once in its bottom-right utility area above Contact/Resume actions, using the unchanged same-origin v4 loader. No route/navigation/carousel addition. Removed obsolete build-time formatting; bounded opaque grid panel and flow-based bottom alignment prevent clipping while preserving the utility location/actions and existing landmarks/caption.

Focused Angular integration/history tests: 73 passed. Full Angular: 119 passed; full mocked Node: 136 passed. Production build passed (265.50 kB initial, 74.70 kB estimated transfer; no budget warnings). Prettier/whitespace checks passed. Approved 19-row snapshot hash unchanged: 5540eb32ceae93f2f73fae6e1a5c4fc1999f63cf46ef29e4994ac043eaa85793. Build-info timestamp changed only through the build. Browser/screenshots, narrow-width/zoom layout and keyboard/accessibility verification remain before commit. No Cloudflare requests, snapshot generation, configuration/Jira changes, commit or push.

## SCRUM-40 home-section placement (awaiting manual review)

James rejected the Hero overlay placement visually; he reports axe zero issues, Lighthouse Accessibility/Best Practices/SEO 100 and Performance 47 for that earlier placement. These are user-observed results, not new audits. Performance cause remains unknown and investigation is a separate follow-up.

Restored Hero TS/template/styles exactly to committed 7048cf6 contents, including compact Last Updated. Home now imports DeploymentHistory once in a named section immediately after Hero and before Portfolio Perspectives. New colocated home.scss uses shared layout-container width and responsive vertical spacing; no floating panel, new route/navigation, generic Smart Grid or consumer configuration changes. App integration assertions verify section order, heading, single history and restored timestamp.

Focused Angular: 73 passed; full Angular: 119 passed. Node not rerun because no Node/acquisition/schema code changed. Production build passed: 265.56 kB initial / 74.85 kB estimated transfer, no budget warnings. Prettier/whitespace passed. Snapshot unchanged (19 rows; SHA-256 5540eb32ceae93f2f73fae6e1a5c4fc1999f63cf46ef29e4994ac043eaa85793). Generated build-info timestamp churn remains. Manual visual/keyboard/reflow acceptance is pending. No Cloudflare request, snapshot regeneration, performance investigation/optimization, Jira, commit, push or deployment.

## SCRUM-40 final presentation cleanup / separate CLS analysis

Home section placement approved. Kept the native table caption but changed duplicate visible feature title to Pipeline attempts (sample caption similarly scoped); home h2 remains authoritative. Consumer default is five rows, offered sizes five/ten, with existing controlled page-size requests; synthetic 19-attempt test verifies five initial rows/four pages. Focused Angular 74 passed; full Angular 120 passed; production build passed (265.56 kB initial / 74.87 kB transfer, no budget warnings). Prettier/whitespace passed. Snapshot hash unchanged. No generic Smart Grid, schema, acquisition or performance code changed.

Separate source-only CLS investigation: footer content is synchronous, disclosure initially closed. Root grid places footer after routed Page. Home is lazy-loaded; initially empty outlet can grow when Hero/carousel arrive, moving footer from viewport bottom. History also grows from no rows during HTTP loading to five populated rows, if present on the measured production revision. Commit 7048cf6 did not render history, so this cannot explain its production shifts. Hero reserves 78svh/72svh, artwork/particles are absolute and image dimensions supplied; carousel reserves 12rem viewport and has uniform heading slides. Last Updated computed synchronously; no downloadable font declaration/link was found. These favor routed-content insertion over a footer/image/font cause, but production trace/revision/viewport needed to establish cause. Recommend stabilizing the confirmed upstream expansion boundary (initial home-route space, or consumer loading space if snapshot arrival is traced), not changing footer positioning. No CLS correction implemented or Lighthouse run; user reports production CLS 0.245 and Performance 86. Await review/trace evidence before fixing; no Cloudflare, snapshot regeneration, Jira, commit, push or deployment.

## Carousel consumer control / keyboard acceptance

James reports SCRUM-40 manual keyboard acceptance passed: scroll region, Previous, Next, Items per page (five/ten), then carousel Previous/Pause/Next and six slide controls, all logical and functional. New carousel input showSlideNavigation defaults true; native @if removes the direct-navigation group/buttons entirely when false. Home opts out; core controls, announcements, autoplay and reduced-motion logic unchanged. Tests added for default/enabled navigation and disabled DOM/core control behavior, plus Home assertions.

Verification blocked by Node Windows/libuv assertion new_time >= loop->time before Angular tests execute; focused retry and full suite abort similarly, one run also emitted esbuild deadlock. Production prebuild generated timestamp but build aborted with same assertion. Prettier write partially ran then aborted with same runtime failure; formatting not fully verified. git diff --check/whitespace checked separately. No application workaround, CLS/performance fix, Cloudflare request, snapshot generation, Jira, commit/push/deploy. Await James/DTS review and functioning runtime to finish verification.

## Carousel projected-count contract

James superseded the fixed-six generic invariant. Carousel now requires only an initially positive projected slide count; Previous/Next wrapping and direct-selection bounds use actual count. Numeric linkedSignal clamps active index when count shrinks. Single-slide consumers do not rotate and expose a disabled rotation control with truthful status; reduced-motion and optional navigation preserved. Generic fixtures use synthetic labels with varied positive counts; Home still supplies/tests its own six slides. Focused Carousel/Home tests passed 27/27 in two files; full suite/build not run per instruction. Teardown test flushes queued framework timers before checking no rotation leak. No Smart Grid/history, acquisition, snapshot, CLS, Jira, commit/push/deploy changes.

## Carousel call-site configuration

Reusable inputs showPreviousNext/showPausePlay/showSlideNavigation default true; autoRotate defaults true and rotationInterval defaults 5000 milliseconds (positive timer-safe integer). Home explicitly sets previous/next and pause/play visible, direct navigation false, autoRotate true, interval 5000; its own projected content supplies the perspective slides. No slideCount input. Rotation-request state follows autoRotate configuration; false starts paused, explicit Play allowed, reduced motion/count still gate actual rotation. Interval changes reschedule timer and status text. Native @if removes disabled control groups from DOM. Dynamic slide-count clamping/empty-transition safety retained.

Focused Carousel-only verification passed 23 tests; no full suite or build. Generic tests cover defaults, independent visibility, paused start/Play, live configuration and interval changes, count changes, wrapping/announcements, reduced motion and cleanup. James's prior SCRUM-40 keyboard acceptance remains recorded. No Home styling, Smart Grid/history behavior, naming contract, snapshot/acquisition, CLS, Jira, commit/push/deploy changes.

## SCRUM-75 - BEDLAM V1

Canonical vector mask installed byte-for-byte at public/assets/brand/djamespoer.com.logo.svg; SHA-256 9a35d8162a08aeedce028bfd487cd2eb610ee425714273ac474ca885e6e4a4a6. Header Home identity now uses the fixed responsive SVG over three transparent generative fields. Five first-party cartridges (Physarum, cyclic CA, point vortex, Gray-Scott, curl noise) share a replaceable contract; random ordered selection activates exactly three. State-derived bounded chatter controls each own CSS layer and slot-specific mask color/opacity/depth. Default speed 0.12, safe bounds, raster slew limiting, permanent readability anchor, native pause/play, reduced-motion suppression, visibility suspension and complete teardown. Runtime/pool dynamically imported; fixed identity survives enhancement failure. See docs/bedlam.md for numerical/boundary details.

Verification: focused BEDLAM/Header 22/22; full Angular 207/207; Node 152/152; production build passed without budget warnings, initial 290.53 kB / estimated transfer 78.79 kB; lazy BEDLAM runtime 6.32 kB / 2.59 kB estimated transfer. jsdom reports unavailable canvas context in integration tests; static fallback exercised, not browser rendering. Canonical asset hash test passed. Browser visual/device/readability, axe and production Lighthouse acceptance remain James's gate. No visual acceptance claimed. Existing uncommitted handoff history and evidence directories remain outside this story's commit boundary.

## SCRUM-75 - Dark veil corrective pass

Removed only the 70% dark overlay above the three canvas fields. Existing canvas opacity, algorithms, speed, and canonical SVG are unchanged. Focused tests 22/22 and canonical asset test 1/1 passed; production build passed without budget warnings; Prettier and whitespace checks passed. James will verify engine visibility and composite readability in production after deployment.

## SCRUM-75 - Header cleanup

Logo treatment frozen at 15-25% canvas opacity with transparent base. Logo remains the sole accessible Home link; redundant Home navigation and adjacent Pause removed. Native footer Pause/Play living identity action controls application-owned pause state; reduced motion and runtime behavior unchanged. Focused tests 43/43, Angular 210/210, Node 152/152, production build and formatting/whitespace checks passed. Production visual acceptance remains pending.

## Home construction-site copy

Added James-approved Pardon the dust section immediately after Hero and before Build & Deployment History, preserving supplied copy and emphasizing opening/closing statements with native strong markup. Existing responsive container and typography retained. Angular 211/211 and production build passed; formatting/whitespace passed. No visual redesign or BEDLAM changes.

## Header navigation IA cleanup

Primary disclosures now About, Work, Perspectives. About contains About, R?sum?, Contact and Follow Me on LinkedIn with original destinations. Shared disclosure keyboard/Escape/mobile behavior retained; logo remains sole Home link. Approved living-identity control hidden with display: none; pause wiring and reduced motion preserved, no BEDLAM visual/runtime tuning. Header 10/10, Angular 212/212, Node 152/152, production build (no budget warnings), formatting and whitespace passed. Generated timestamp excluded.

## About authored content

Replaced About scaffold with James-approved verbatim copy, one H1, emphasized opening/central question/closing, existing responsive container and readable paragraph measure. Existing lazy /about route and dropdown destination unchanged; BEDLAM untouched. Focused 11/11, Angular 213/213, Node 152/152, production build (no budget warnings), formatting and whitespace passed. Generated timestamp excluded; browser visual acceptance not claimed.

## Home seven-slide carousel restructure

Carousel is now the first Home visual. Existing Hero is reused inside the new lead Under Construction / djamespoer.com slide with a Home link; existing artwork, particle policy and utilities retained. Six Perspective slides follow in unchanged order/content. Persistent Home H1 sits outside rotating slides; Hero uses a slide heading and container-based sizing in carousel mode. Construction-site copy follows carousel; history is last. Generic carousel count/navigation already derives from projected content; five-second timing unchanged. Focused carousel/Home/bootstrap 42/42, Angular 213/213, Node 152/152, production build (no budget warnings), formatting/whitespace passed. Timestamp excluded; real-browser/mobile acceptance remains pending.

## Carousel label/counter cleanup

Removed visible carousel H2 and named native section directly with aria-label Portfolio Perspectives. Counter visually hidden using existing accessibility utility; slide position labels/live-region behavior, controls/timing/order preserved. Pardon the dust remains H2. Included previously approved Resume/LinkedIn label cleanup, destinations unchanged. Focused 41/41, Angular 213/213, production build (no budget warnings), formatting/whitespace passed. Browser axe not available; production acceptance remains pending. Timestamp excluded.

## Home heading and spacing correction

Removed-carousel-heading regression was Home H1 followed by active Under Construction H3; all seven slide headings now H2 with separate presentation hooks. Carousel retains direct accessible name and visually hidden counter; Pardon the dust remains H2. Home overrides carousel start padding to 0.75-1.5rem (generic default retained); history end padding now 0.75-1.5rem instead of 2-4rem. Header/Page/footer and Smart Grid spacing otherwise untouched; no negative margins. Focused 47/47, Angular 213/213, Node 152/152, production build without budget warnings, formatting/whitespace passed. Desktop/mobile appearance and production axe/Lighthouse not measured here; acceptance pending. Timestamp excluded.

## Routed-page layout ownership migration

Page now owns routed outer spacing (0.75-1.5rem top), the existing 80rem responsive canvas and gutters. Shared editorial tracks center readable 70ch content; real media and Work cards can span the canvas, with no reserved supporting column. About, Work, CaseStudy and ProofPage no longer own duplicated outer padding/containers. Home explicitly selects independent layout; lazy routes and blocking initial navigation remain intact.

Verified representative About, Work, TCC, Engineering and Home route transitions and one main landmark: focused 27/27; Angular 214/214; Node 152/152; production build and formatting/whitespace passed. Initial bundle 292.69 kB / estimated transfer 79.29 kB, no budget warnings. Browser visual/reflow and axe acceptance remain unverified in this environment. Generated timestamp excluded.

## Editorial supporting-content capability

Completed the routed-canvas directive on top of ee4ed3e: optional editorial-pair wrappers support primary content followed by real supporting material, using unequal flexible tracks and the existing 48rem artwork-compact transition to a single source-order column. No current page adds placeholder material or reserves an empty column. Use editorial-wide for full-canvas media; use editorial-pair only when supporting content exists. Page retains sole outer-spacing/canvas/gutter ownership and Home remains independent.

Focused layout/routing 27/27, Angular 214/214, Node 153/153 (including paired-layout Sass regression), production build passed without budget warnings; initial 293.21 kB / estimated transfer 79.36 kB. Formatting and whitespace passed. Browser visual/reflow/overflow and axe acceptance remain pending; generated timestamp excluded.

## Retired Work index and global route fallback

The exact /work route now redirects to Home with pathMatch full; the final wildcard also redirects to Home. Five authored /work/* case studies and all six Perspectives remain lazy and unchanged. Removed Work landing component/template/styles, its index-only tests, All Work navigation and case-study links, and the obsolete showWorkLink input. Case-study route coverage moved to app.routes.spec.ts; blocking-bootstrap coverage now excludes redirect-only entries from lazy-component assertions. Historical documentation remains historical.

Verified redirects, legitimate routes, one main landmark and mocked browser back/forward restoration. Focused 44/44 plus final routing 7/7; full Angular 216/216; Node 153/153; production build passed, initial 293.18 kB / estimated transfer 79.48 kB without budget warnings. Prettier/whitespace passed. Real-browser history acceptance remains unmeasured. Generated build timestamp excluded.

## Thingamajob Home visual placeholder

James authorized scenery only, not SCRUM-33 functionality. No earlier Aside component was recovered; a minimal native named aside projects the kiosk. Home now uses the shared supporting-first editorial pair: Thingamajob left, unchanged Pardon the dust copy right, below the unchanged seven-slide carousel and above history. At the existing 48rem transition the pair stacks in source order. No other page uses the new modifier.

Kiosk anatomy includes a roof/sign, bezel/screen, instruction/status areas and native disabled preview file/buttons. No handlers, uploads, analysis, scores, API or state machine. Semantic surface custom properties/system-color fallbacks prepare later theming; the decorative black/yellow construction tape is deliberately fixed and aria-hidden, with construction status supplied as real text. Controls are provisional visual anatomy, not a frozen functional contract.

Focused Home/Aside/placeholder/bootstrap 23/23, Angular 217/217, Node 153/153, production build without budget warnings (293.28 kB initial, 79.33 kB estimated transfer), formatting/whitespace passed. Real-browser visual/reflow/axe acceptance remains pending. Timestamp noise and unrelated material excluded.

## SCRUM-77 first foundation slice

Preparation gate PASS was confirmed by James before implementation. Sass themes/_index.scss now owns the Teetotaler map and property generator: 17 semantic tokens preserve exact accepted page, native-button, navigation-dropdown and carousel colors. Root-only data-theme scopes isolate nested Perspective artwork selectors. ThemeState initializes Teetotaler through an application initializer before bootstrap, exposes readonly signal state and rejects unimplemented themes; Angular contains no palette values. No selection UI, drink palettes, Dusk-to-Dusk or BEDLAM/artwork/Thingamajob changes. Construction tape remains fixed.

Focused 35/35, Angular 223/223, Node 155/155; parity covers every migrated value and seven enabled-text contrast pairings. Production build passed without budget warnings (294.88 kB initial / 79.67 kB estimated transfer); formatting/whitespace passed. New browser visual/axe parity acceptance is pending. Disabled-alpha, artwork and full future-theme contrast matrices remain later validation. Generated timestamp and unrelated existing handoff edits excluded. Stop for review before individual drink palettes.

## SCRUM-77 theme-selection IA correction

Primary navigation owns the Theme disclosure after About, Work and Perspectives. Thingamajob remains the future job-evaluation kiosk, never the theme selector; its black/yellow tape remains fixed. The menu derives only implemented themes from ThemeState.availableThemes, initially Teetotaler alone, with accessible pressed state. Future palettes and Dusk-to-Dusk are absent until functional. Selection uses ThemeState and root data-theme; shared disclosure, Escape/focus and mobile behavior are preserved. SCRUM-77 documentation reflects this boundary.

Focused Header/ThemeState 12/12, full Angular 224/224, production build and Prettier/whitespace passed. Existing jsdom canvas warnings remain; real-browser visual/axe acceptance is pending. Generated timestamp excluded.

## SCRUM-77 static anchors: Tequila Sunrise

Autonomous static-only run authorized by James. Tequila Sunrise is available through ThemeState/root scopes. Added evidence-driven kiosk/input, grid, footer-divider and disabled-opacity roles while preserving Teetotaler literals/system colors. New palettes use two-tone focus and deliberate native control colors; no artwork/BEDLAM/functional kiosk changes. Build-time contrast/transition diagnostics are not shipped runtime code. Learning log: docs/themes/scrum-77-static-anchors.md. Focused 27/27, Angular 224/224, Node 158/158, production build, formatting and whitespace passed. Browser/axe acceptance remains pending; living engine absent. Continuing with Mojito.

## SCRUM-77 Mojito checkpoint

Mojito bright-daytime anchor passes; Sunrise-to-Mojito 1,001-state sampling passes all tested pairings (minimum text 6.298, UI 5.484). Prior themes and Teetotaler values revalidated. Theme/contrast 5/5, focused 12/12, Angular 224/224, Node 158/158, production build and formatting/whitespace passed. No new shared roles. Browser/axe pending. Continuing to Piña Colada; living engine absent. Full token records and learning: docs/themes/scrum-77-static-anchors.md.

## SCRUM-77 Piña Colada checkpoint

Piña Colada light-daytime anchor passes. Mojito-to-Piña Colada sampling is SAFE (minimum text 6.199, UI 5.299). No new shared roles; all completed themes and Teetotaler revalidated. Theme/contrast 5/5, focused 12/12, Angular 224/224, Node 158/158, production build and formatting/whitespace passed. Browser/axe pending. Corrected shell-transfer encoding in the preceding learning notes. Next Mai Tai; no living engine.

## SCRUM-77 Mai Tai checkpoint

Golden-hour Mai Tai passes all pairings and prior-theme regressions. Piña Colada-to-Mai Tai sampled SAFE (minimum text 6.117, UI 5.299); no new roles or reorder. Theme/contrast 5/5, focused 12/12, Angular 224/224, Node 158/158, production build and formatting/whitespace passed. Browser/axe pending. Next Tequila Sunset; inversion analysis remains ahead. Full tokens in the static-anchor learning log.

## SCRUM-77 Tequila Sunset checkpoint

Dusk anchor passes while retaining outgoing light polarity. Mai Tai-to-Sunset sampled SAFE (minimum text 5.809, UI 5.030). Prior themes revalidated; no new roles or reorder. Theme/contrast 5/5, focused 12/12, Angular 224/224, Node 158/158, production build and formatting/whitespace passed. Browser/axe pending. Next Rum Runner requires explicit polarity-crossover diagnostics; no living engine.

## SCRUM-77 Rum Runner checkpoint

Night anchor passes (minimum text 8.614, UI 6.053), with all prior endpoints revalidated. Dusk direct interpolation is explicitly UNSAFE: near-1:1 valleys; recommended atomic Sunset-to-Rum Runner semantic-bundle hop, not a faster clock. Existing foreground luminances have no shared safe surface interval; coupled surface/foreground leap is required with these endpoints. Full analysis in static-anchor log. No interpolation runtime or BEDLAM change. Theme/contrast 5/5, focused 12/12, Angular 224/224, Node 158/158, production build and formatting/whitespace passed. Browser/axe pending. Continuing to pre-dawn Bloody Mary.

## SCRUM-77 static-anchor run complete

Seven independent green static checkpoints: Tequila Sunrise, Mojito, Piña Colada, Mai Tai, Tequila Sunset, Rum Runner and Bloody Mary. Menu exposes those plus default Teetotaler only. Shared roles preserve Teetotaler values; no BEDLAM/artwork/tape/functionality change. Exact tokens, per-theme learning and full transition map: docs/themes/scrum-77-static-anchors.md. Sampled same-polarity paths pass; dusk and dawn direct interpolations fail near 1:1. Recommended coupled atomic endpoint hops with documented luminance gaps; no runtime interpolation/scheduler/living menu option. Final theme 7/7, focused 12/12, Angular 224/224, Node 160/160, production build (302.85 kB / 80.87 kB estimated transfer), formatting/whitespace passed. Test-only Sass import corrected before final full gate. Existing canvas warnings remain. Browser surfaces unavailable; visual/axe/Lighthouse acceptance pending. Authorized static sequence complete; stop for human review, not further palettes or living implementation. Generated timestamp and unrelated/private/evidence work excluded.

## SCRUM-77 nav-menu action-button cleanup

Read comment 10062: James approved manual visual theme acceptance 7/7 on 2026-10-12; theme-specific automated axe/Lighthouse evidence remains separate because Lighthouse resets state to Teetotaler. Do not infer that evidence is complete. Added reusable nav-menu-button in base/buttons with a pure shared nav-menu-item Sass mixin, also consumed by existing Header dropdown links. Native Theme buttons now match menu typography, full-row alignment/spacing and underline hover/current states, with transparent borderless chrome and inherited semantic navigation foreground. Existing focus rules, pressed state, selection, Escape/mobile behavior and top-level triggers preserved. Removed obsolete theme-specific presentation hook. No palette, ThemeState, BEDLAM or Living Mode changes.

Focused Header/ThemeState 12/12; focused Sass/theme 16/16; full Angular 224/224; Node 161/161; production build passed (303.56 kB initial / 80.94 kB estimated transfer), Prettier/whitespace passed. Existing jsdom canvas warnings remain. New nav styling browser acceptance and theme-specific axe/Lighthouse are not claimed. Generated timestamp and unrelated work excluded.

## SCRUM-77 rendered-theme evidence tooling

Approved development-only puppeteer-core 25.13.0, lighthouse 13.5.0 and axe-core 4.14.0 installed; no browser download. npm run evidence:themes drives installed Chrome in an isolated owned temporary profile. Real theme-menu selection, five identity checkpoints (root/pressed state/all semantic tokens/computed body colors/route/one main), transient root-theme mutation and navigation detection fail closed. Snapshot accessibility only; Performance/loading metrics Not captured. Source/runner hashes, expected-SHA provenance, tool versions and raw report hashes are recorded under ignored tmp/theme-evidence. Expected deployed SHA is an operator assertion, not Cloudflare attestation. No application/ThemeState/palette/hero/BEDLAM changes or recurring Jira publishing. Locked wipes remain documented, unimplemented.

Actual optimized-local matrix: all eight themes x four routes x two widths, plus open Theme menu on Home = 80 states. 80/80 identity stable, zero axe violations, Lighthouse snapshot accessibility 100 throughout. 48 routed states PASS; 32 Home states REVIEW_REQUIRED for the same image-background contrast incomplete rule on four construction-Hero elements. Coach accepted this static checkpoint; image-background reviews are not confirmed failures and require no further investigation for this gate. Final production capture remains separate. No rules were suppressed or palettes altered. Final Teetotaler/Mojito About smoke 2/2 PASS. Full artifacts: tmp/theme-evidence/2026-10-12T21-20-54-274Z/; final-report smoke: tmp/theme-evidence/2026-10-12T21-27-41-713Z/. Only local measurement is claimed. Verified current deployed SHA still awaited before production execution.

Runner tests 3/3; Header/ThemeState 12/12; Angular 224/224; Node 164/164; production build 303.56 kB / 80.96 kB estimated transfer; formatting/whitespace pass. CSS .6/0.6 serialization is normalized with regression coverage. Existing canvas warnings and npm native install-script warnings remain; no toolchain/config changes. Coach accepted the static evidence checkpoint and authorized Living Mode/wipes. No intermediate sampling or wall-clock cycle observation is required. The referenced existing onboarding/motion-profile contract was not found in the repository or SCRUM-77; clarification is pending before creating motion behavior. Operator and decision record: docs/themes/scrum-77-polarity-wipes-and-evidence-plan.md. Generated timestamp, unrelated work and raw artifacts excluded.

## SCRUM-77 Living Mode and polarity wipes

SBS withdrew the nonexistent onboarding/motion-profile requirement. Implemented lazy Dusk-to-Dusk through existing Theme navigation/ThemeState, with Teetotaler default and unchanged Sass anchor palettes. Five 48-minute same-polarity spans interpolate semantic colors once per second outside Angular; two configurable-in-code 400ms native complete-root snapshot wipes replace Sunset with Rum Runner horizontally left-to-right and Bloody Mary with Sunrise bottom-to-top at the exact compliant endpoints. No polarity interpolation, crossfade, cloned DOM, persistence, onboarding or control panel. Reduced motion uses atomic anchors; unsupported/failed captures atomically hop. Static selection cancels runtime/transition and clears temporary tokens.

Controlled-time focused tests 21/21; Angular 233/233; Node 163/163 (obsolete exhaustive sampling replaced by wipe-contract checks); npm production build passed, 304.98 kB initial / 81.41 kB estimated transfer, lazy living engine 2.79 kB / 1.18 kB transfer. Existing jsdom canvas warnings remain. Chrome optimized-local /about at desktop 1440x900 and narrow 400x900 captured both real 400ms wipes at 200ms midpoint and completion: distinct clips, opacity 1, complete incoming anchor, no inline polarity colors, Dusk-to-Dusk pressed, one main; axe 0 violations/incomplete at both widths. Artifacts preserved in ignored tmp/living-wipe-evidence/. No four-hour wait or intermediate contrast sampling. Human timing/direction and exact-SHA production acceptance remain separate. Generated timestamp and unrelated/private/evidence files excluded.

## SCRUM-77 production Living evidence path

Evidence-only change: evidence:themes --mode living selects real Dusk-to-Dusk in isolated Chrome, injects a controlled browser clock, and freezes native wipe snapshots at 200ms. No app/timing/default/storage changes. Five checkpoints per scan fail closed on root/pressed selection, clock/performance.now, tokens/body colors, route/navigation, one main, and wipe identity. Eight meaningful cycle states and a machine-verifiable rendered advancement assertion; Lighthouse snapshot Accessibility, never navigation Performance.

Production /about desktop and narrow: 16 states passed, axe 0 violations/incomplete and Lighthouse snapshot Accessibility 100 throughout; both 400ms wipe directions/inverse landings and cycle wrap captured. Background changed rgb(255, 243, 214) -> rgb(245, 245, 226) over controlled 30-second -> 24-minute positions. Raw reports in ignored tmp/living-theme-evidence/. Full deployed SHA not independently verified: expected 398d96266185a8a1410ff985485278b2660e1e0a; public history correlates short 398d962 only. Additional Home scan correctly stopped on existing Engineering motion-button label-content-name-mismatch (visible Pause animation versus accessible Pause Engineering particle animation). Not a palette contrast failure; no application fix or palette change made. Static image-background reviews remain preserved, not chased.

## SCRUM-77 locked Sunset-first Living correction

Living runtime order now Sunset -> Rum Runner -> Bloody Mary -> Sunrise -> Mojito -> Piña Colada -> Mai Tai -> Sunset. Dusk-to-Dusk selection/reselection starts at Sunset/t=0. Static menu order, named-theme static locking/cancellation, Teetotaler bootstrap, palettes, five 48-minute spans/two 400ms wipes and no-persistence behavior are preserved. First-wipe startup eligibility/scheduling is covered so the newly first boundary is not skipped. Previous Sunrise-first capture records remain historical.

Local uncommitted runner updated to ten corrected checkpoints per width, including exact Sunset t=0, both wipes, resumed night/day progression and cycle wrap. Optimized /about desktop/narrow: 20/20 PASS, axe 0 violations/incomplete, Lighthouse snapshot Accessibility 100; artifacts in ignored tmp/living-theme-evidence/2026-10-13T13-12-24-121Z/. No claim that these local corrections are deployed at the baseline SHA. No commit/push in this pass.

Final correction gates: focused Angular 22/22, full Angular 234/234, harness 7/7, Node 167/167, production build 304.98 kB initial / 81.44 kB estimated transfer, Prettier and whitespace passed. Initial startup/stale-offset test failures were corrected; existing jsdom canvas warnings remain. Generated timestamp restored.

## SCRUM-80 trusted identity/workspace checkpoint

Server-only foundation in server/thingamajob: signed Cloudflare Access human JWT validation through jose 6.2.12, trusted issuer/audience/JWKS, identity-only D1 schema, active membership and separate owner checks, opaque immutable request scopes, fresh revocation checks and committing-SQL authorization predicate. Trusted two-owner provisioning is atomic and accepts no browser identity/ownership assertions. No Angular imports, Worker entry point, endpoint, R2, career evidence, claims, UNKNOWNs or LLM work.

Security tests 25/25 use real signed fictional JWTs and SQLite-backed production queries; server TypeScript check passed. Full Angular 234/234, combined Node 192/192, normal npm production build (304.98 kB initial / 81.35 kB estimated transfer), Prettier and whitespace passed. Existing jsdom canvas warnings remain. Generated timestamp restored; unrelated edits/private/evidence artifacts excluded.

Live Access configuration, real James/Erica subject bindings, D1 provisioning and protected deployment are not verified by local tests. No credentials/private identifiers were requested or committed. Runtime/resource integration is deferred to SCRUM-81 after Coach review; do not begin it automatically. Setup/trust boundaries and test commands: server/thingamajob/README.md.

## Public main baseline reconciliation - 2026-10-17

Owner-approved path-scoped alignment from main beb5a7b to deployed public source d40a670; no wholesale merge. New workflow-port.ts holds public method signatures; portfolio-workflow no longer imports protected WorkflowApi. Server tree, protected API/tests/hosts/entrypoints/build config excluded. Build/budgets pass. Public demo mounts with zero API requests; build inputs exclude protected API/host/server/entrypoints. No new visual/product changes in baseline. Next: Daily Scrum Brief/Product Journal through Cloudflare Git integration.

## Daily brief and Product Journal activation - 2026-10-17

Public main baseline reconciled at e5bddbd (Cloudflare Git build succeeded, Worker 0eca2803-1c11-4e67-84a7-5e9d041d1431); old main beb5a7b, deployed source d40a670. Server tree unchanged; protected API/hosts/entrypoints/build wiring excluded. WorkflowPort type-only decoupling preserves public demo, no API requests/imports. Existing brief component/generator reused from 1341ea7. Public Git-versioned journal preserves approved October 16 entry and same-day upsert; /product-journal and dated route, homepage link. Seven generator/history tests and two existing component tests pass; build/budgets and desktop/390 route checks pass. Schedule 14:00/15:00 UTC plus Eastern hour-10 gate, seven days; manual bypass only hour. Main-only content write permission, commit only generated snapshot/journal after build; Cloudflare Git integration deploys; served JSON hash confirms publication. No direct CF deployment credentials/command/model calls. Current verified public status expires October 24. Next: push feature, confirm Git build, dispatch workflow now for October 17 and verify LIVE.

## Historical Product Journal backfill
Added retrospective October 2-15 editorial entries from dated Git/handoff evidence; preserved October 16/17 entries and latest pointer. Missing October 8 activity/plans and unrecorded impediments remain explicitly unknown. Historical editorial notes do not add or alter Buildometer observations or production daily-report history. Backfill generation/publication is dated October 18, not falsely backdated. Production readback is the acceptance check.


## Bedlam emitter correction
Replaced oversized slow cloud drift with small, staggered outward emissions anchored along the canonical letter band. Shared seeded engine and per-instance overrides remain; tuning is centralized in src/app/components/bedlam/tuning.ts. Desktop four layers, mobile two; dark-theme silhouette containment/shadow unchanged. Local Chrome checked eight themes at 1440/390, evolving transforms, reduced motion, no overflow or page errors; inspected light/dark composites. Production build/budgets pass. No additional test campaign.


## Bedlam anti-plume tuning
Kept evolution speed 0.7; reduced feature scale, opacity and persistence; increased density, depth and lateral spread, enabling the existing thin ribbon layer. Added only an independent verticalSpread knob because the shared spread previously coupled lateral and vertical travel. No engine redesign, particles or unrelated UI changes. Production build/deploy and live behavior are the acceptance path.


## Recruiter-safe Bedlam follow-up
Final tuning-only pass: scale 0.32 to 0.3, opacity 0.38 to 0.28, persistence 0.18 to 0.1, verticalSpread 0.12 to 0.06. Density remains maximum 1; speed remains 0.7. Historical failure note retained, but original recording is still unavailable and explicitly pending. Inspect live result before retaining enabled treatment; no redesign or new test campaign.


## Bedlam recruiter-safe production fallback
Owner review still rejects plume behavior at minimum scale/persistence and maximum density/depth. Disabled all procedural layer types through existing tuning.ts switches; preserved engine, recipe values, canonical identity and theme shadow. No redesign or animation-speed increase. Archived original recording and provenance remain under docs/case-studies/djamespoer. Build/deploy plus live wordmark/zero-layer verification is acceptance.



## Operation BEANO - isolated, not deployed
Replaced emission slots/envelopes with one silhouette-derived SVG field, two seeded noise clocks and centralized field controls. Local build/budgets and five focused tests pass; Chrome checked eight themes at desktop/mobile, reduced motion, forced colors, offscreen pause and 56 seconds of active evolution. Visual result still reads as fine textured/roughened lettering; active filter redraw cost needs care (see docs/bedlam.md). Keep recruiter-safe bd9f3bf on PROD. Preserve this experiment on feature/operation-beano only; no automatic promotion. Prior evidence/recording and historical descriptions retained.


## Corrected BEANO: field beneath mask (not deployed)
Removed letter influence/dilation entirely. Canonical alpha clips an independent seeded field in every theme; no object envelopes or outside coverage. Coarser/higher-contrast field reads as restrained internal material movement with clean outer geometry. Cached-noise/offset variant did not materially lower observed task cost (~7.6s/56s including seven screenshots; negligible JS). Local build and focused five tests/browser checks pass, but rendering cost/visual impact remain below release confidence. Preserve on feature/operation-beano; PROD remains recruiter-safe bd9f3bf, not this experiment. See docs/bedlam.md for current controls and evidence caveats.


## Owner-directed pre-fart restoration (feature branch only)
Restored 909072d Bedlam (last engine revision 9ee64f2); verified exact seeded recipe equality and extracted real X/Y travel, blur, scene-opacity and CSS playback handles with unchanged defaults. Central tuning.ts and docs/bedlam-pre-fart-tuning.md are authoritative. Removed only Bedlam prefers-reduced-motion suppression by explicit owner instruction; forced colors and visibility pausing retained. Local build, five focused tests and Chrome desktop/mobile motion checks pass for both media settings. No art direction or PROD deployment. Preserve BEANO/evidence branches; PROD stays bd9f3bf.


## No-blob masked-material release
Replaced historical blob with 3 static gradient planes (2 mobile), transform-only motion behind canonical alpha. Central new tuning.ts controls; no emissions/noise filters/JS frame loop. Unequal seamless cycles avoid short composite restart. Observed desktop 72s/mobile 40s; all themes, reduced-motion-on motion, forced colors, offscreen pause and no overflow/page errors verified. Build/prerender/budgets + five scoped tests pass. Isolated 12s mobile-viewport sample: paused task .00176s vs Bedlam-only active .04326s, script/layout zero; not GPU/battery evidence. Proceeding through authorized PROD release after visual acceptance. Earlier algorithms/artifacts remain historical in Git/docs.


## Historical composition correction
Restored 909072d composition wrappers/theme CSS around unchanged 40c29f1 moving material. Non-dark themes: black wordmark over header-clipped material; Rum Runner/Bloody Mary: canonical masked scene, navigation-foreground backing, silhouette shadow. No engine/seed/tuning/motion/resource edits. Material backing extent adjusted only to eliminate visible rotated backing edges. Browser comparison to independently compiled historical CSS passes all eight themes at 1440/390; build/budgets and five focused tests pass. Authorized PROD release follows. Earlier all-theme-mask documentation is historical, not current.


## Owner-directed exact Bedlam rollback
Restored every file under src/app/components/bedlam and docs/bedlam-pre-fart-tuning.md byte-for-byte from 22f2590e41c564fb7a4e26315515ab1d9b7f2c93. No material-plane code or later tuning retained in runtime. Historical defaults, removal of reduced-motion suppression, forced colors and resource pausing are exactly target state. Later experiments/evidence remain in history. Authorized PROD rollback uses normal release build; verify target-byte equality and live legacy layer/duration behavior.


## Daily Scrum dispatch diagnosis/fix - October 19
Actual production Cron captured the Oct19 measurement report at 10:00:44 Eastern, but scheduled Worker had no GitHub dispatch code; GH run history has no Oct19 editorial run, journal still Oct17. Added narrow Worker -> existing workflow_dispatch bridge with private per-date conditional R2 receipts and authenticated run-now endpoint /api/buildometer/reports/dispatch-brief. No Actions cron, workflow/generator/status/content changes. Existing measurement collector remains independent. Tests/typecheck pass. Live completion requires SCRUM_BRIEF_GITHUB_TOKEN (repo-only Actions write) configured as Worker secret; inventory currently lacks it and Windows User env has no GH dispatch credential. Do not claim today's publication until real GitHub run and PROD journal readback. Keep exact pre-fart Bedlam unchanged.

Real production run-now check exposed Cloudflare's empty POST as a non-null body stream. Corrected validation to inspect actual empty content; directly relevant regression fixture added. Owner confirmed no GitHub dispatch credential is configured. Real dispatch/publication remains blocked on SCRUM_BRIEF_GITHUB_TOKEN; do not use a broad Git credential as an undeclared production substitute.
## djamespoer.com conservatory artwork integration — October 22

Coach corrected the supplied TCC-named drop-in's destination: it replaces the
existing djamespoer.com slide, not TCC. PortfolioSlide keeps its title, supporting
line and /work/djamespoer Explore link; Home/Carousel and the eleven-slide order
are unchanged. TCC/D&R remain absent. Original assets/history remain preserved.

Supplied four-layer AVIF/WebP artwork is byte-identical to the manifest, archived
masters/prompts under artwork/portfolio-conservatory. Common geometry, mobile
crop, aperture masks, overscan and supplied motion timings are preserved. Moved
animation declarations beside keyframes to correct the supplied adapter's
Angular cross-stylesheet keyframe-scoping defect. Motion honors active slide,
visibility/intersection, independent pause and reduced motion; forced colors
retains semantic copy with decorative art hidden.

Production build/budgets pass, initial 443.66 kB; existing focused carousel tests
23/23. Chrome 1440px/390px: correct copy/destination/slide 11, four valid AVIFs
(64,560/24,958 bytes), no new artwork requests before selection, one Engineering
request, unchanged viewport height, moving/paused layers, reduced motion,
forced colors, keyboard Explore, scoped axe zero, no overflow/browser errors.
No backend, metric, career-source, Bedlam or other-slide changes.
## October 22 — additional djamespoer.com beach slides

Added supplied Sunset and Moonlight scenes after the live conservatory (13 total
slides). Both retain djamespoer.com / The portfolio is the proof. / Explore to
/work/djamespoer. TCC and D&R remain excluded; earlier assets/history are intact.
Supplied layered AVIF/WebP, registration/masks, responsive crops and distinct
Magic preserved. Animation references and keyframes share the motion stylesheet
for Angular scoping. Controls use existing action icons/UI font; no new package.

Home alone supplies a stable 2:1 mobile carousel slot. Beaches use that crop;
original 3:1 scenes stay centered and uncropped. Desktop remains 3:1. No carousel
behavior, prerender/LCP discovery, backend, metrics or unrelated components changed.

Build/budgets pass (443.66 kB initial); focused existing carousel tests 23/23.
Chrome 1440px/390px: assembled motion phases and pointer extremes inspected,
keyboard pause/resume, reduced motion, forced colors, scoped axe zero, correct
copy/Explore, no overflow or browser/asset errors. Both scenes lazy until selected;
Engineering remains one parser-discovered image. Selected AVIF bodies: Sunset
59,569/22,427 B and Moonlight 59,138/21,845 B desktop/mobile; shared glow fetched
once. Masters/prompts/manifests archived under artwork/djp-beaches, never shipped
as browser assets. Deploy through main's normal Cloudflare Git pipeline and
verify the resulting live release.

## SCRUM-164 article publication — November 3

James approved production publication in the work order, superseding the ticket's older staging hold. Added the complete approved Software Development Is Never Done / Just Done Enough for Now copy (139 blocks, 12 body headings) with three internal project links and checked primary research sources. Approved manuscript: docs/articles/approved/05-software-development-is-never-done.md; lazy content: never-done.content.ts. Existing Article/ArticleIndex/Header, themes and CSS reused.

Article ordering now derives centrally from ISO publication dates, newest first, with stable same-day ordering. Old content and lazy-route bindings now use slugs instead of array positions, preserving all existing routes when the catalog is sorted. Shared registry supplies metadata/BlogPosting/canonical/prerender/sitemap; the exact subtitle is separate from the new SEO description.

5 discoverability tests and 4 focused article tests passed; one local production build passed (62 prerenders, 476.19 kB initial / 119.79 kB transfer), with existing nonfatal module-type and Rigby stylesheet warnings. Built Chrome 1440/390: all 139 source blocks preserved, correct menu/index/related order, all five routes 200/correct H1, one main/H1, no overflow/page errors, axe zero for WCAG 2/2.1/2.2 A/AA tags, native keyboard focus/current-page state and browser accessibility-tree heading pass; Teetotaler and Rum Runner checked. No spoken-screen-reader or new Lighthouse benchmark claimed. Initial browser fixture needed a theme-render wait and one keyboard timing rerun; no application change was required. GA and external requests blocked in QA. Evidence: tmp/scrum-164-local/validation.json and screenshots; publication receipt to be recorded in SCRUM-164 after the existing main/Workers Builds release and live verification. Unrelated resume/telemetry worktrees preserved.

## SCRUM-164 verified production receipt — November 3

Published implementation e2bbc52206a6b618089579cc0cd2d98141cf1c50 to main. Existing Workers Builds succeeded: 039070c9-a1c6-417a-8d6a-01ae5392200a, GitHub check 126348749054. Worker djamespoer-com version 5f103440-d874-4c8b-bf8d-e297595f9c2b activated at 100% (2026-11-04T02:29:36.440Z, November 3 Eastern). Live article: https://djamespoer.com/blognostisphere/software-development-is-never-done.

Live 1440/390: all 139 approved blocks, correct subtitle/menu/related ordering, one H1/main, no overflow, axe zero. Fresh mobile keyboard check confirms native menu operation, correct current-page link, visible 3px focus and accessible heading. Index and all five article routes work; all three internal destinations return 200. Initial HTML includes article/canonical/BlogPosting and sitemap contains dated entry. Local light/dark checks reused. Initial combined live fixture hit deferred-footer/keyboard timing; focused fresh-session checks passed without application changes. No spoken-screen-reader or Lighthouse benchmark claimed. Evidence: tmp/release-receipt.json, tmp/release-checks.json, tmp/scrum-164-local/validation.json and tmp/scrum-164-live/validation.json/screenshots. SCRUM-164 records durable release results. Receipt-only local documentation; do not deploy again for these notes.

## New article cookie — November 4

Added article-never-done to COOKIE_TRAIL for /blognostisphere/software-development-is-never-done using the existing page-end placement. Existing cookie IDs/flavors and saved jars preserved; total follows the registry. Six focused cookie-hunt tests and Angular production build passed (62 prerendered routes); existing Rigby stylesheet warnings remain. No article copy or telemetry changes. Local change only, awaiting release.

## SCRUM-165 social treatment correction — 2026-11-04
Local changes only. Four matching Font Awesome foreground masks (LinkedIn, X, Facebook, Bluesky); Facebook owner-confirmed URL https://www.facebook.com/djamespoer. One BEDLAM per footer button. Root theme tokens choose complementary mark/background composition; nav uses static icons only. Shared 48px buttons / 24px icons / 12px gaps. No BEDLAM padding or fade; fade belongs to navbar. Hover/focus preserve geometry; keyboard focus has two-tone ring. Configurable mask/layout/maskSize/maskPosition/speed/skyPreview/paused. See docs/bedlam.md.
Validation: 35 focused component tests passed, final production build passed (existing Rigby stylesheet warnings). Local browser verified both theme compositions, four equal 48x48 buttons, one field per button, hover/focus and reduced-motion scene removal. Nothing pushed or deployed.

## SCRUM-165 matching icon sets — owner correction
Supersedes the single-mask asset/composite approach above: eight physical SVGs in
public/assets/social/{positive,negative}/. Four matching logo pairs share exact
geometry and 48px artboards with 24px glyph extents. Added optional negativeMask
input; root theme selects one foreground mask, one BEDLAM field per button.
Nav uses static positive marks. All footer buttons remain 48x48 with 12px gaps
and zero padding, including hover and keyboard focus. Verification: 35 focused
tests and final build passed (existing Rigby stylesheet warnings). Actual preview
browser assertions passed for every service/theme/state; reduced motion verified.
Unpushed and undeployed. See docs/bedlam.md and asset README.

## Creative Town emergency clearance correction — 2026-11-04
Removed unconditional charades performer mime/sway. Hero presentation places donkey on foreground ground, reserves 20 scene-pixel clearance, routes movable actors (including pig) around it and game furniture, and adds ground alternatives for blocked role slots. Selector/cast manifest unchanged. Verified 12 targeted draws with Sanders/Kermit together: no target overlaps, Sanders animation none, no unresolved placements; final build passed. Unrelated generated changes preserved and excluded from commit.


## SCRUM-169 + SCRUM-141 ? November 5 local analytics review

Isolated branch `feature/scrum-169-rigby-analytics` in `C:/Dev/djamespoer.com/.worktrees/scrum-169`, based on verified origin/main `fc0b866`. Parent dirty `test/client-one-candidate-review` preserved; no Step2 Git writes, worktree pruning, cleanup, protected-artifact access or OneDrive restart. This named review worktree owns its lockfile-installed dependencies and ignored QA evidence; retain pending review. No push/deployment or live experiment.

169: visible native-GA-session exposure denominator, real play/biscuit controls, cookie discovery vs successful delivery, explicit dismissal/bring-back vs saved-off; existing Rigby/jar stores reused. 141: existing lifecycle preserved; method/file selection and successful server intake added, failure stage and duplicate/stale result-view protection. Shared runtime allowlist reuses preserved 141 work; separate explicit analytics consent defaults off; reversible internal marker suppresses page views/custom events. Preference changes reload the tag/queue and notify other tabs. No private input/filenames/URLs/IDs to GA; existing operational backend/90-day policy unchanged.

90 focused tests and 8 bootstrap/report Node tests passed; final production build passed (64 prerenders, 484.87 kB initial), existing Rigby SCSS/module warnings. Unqualified full npm test blocked by two unchanged authored-study type errors; excluding that file yields 31 failures reproduced on unchanged HEAD (353 passing with new tests vs baseline 330). No unrelated fixes. Controlled installed-Chrome pointer/keyboard, consent/internal/reloads, Rigby and fictional evaluator checks passed; scoped axe zero, 1440/390 reflow, no page errors or public GA/provider traffic. Generated churn restored.

Event dictionary, storage/reset lifetimes, reproducible GA requests + session SQL, historical-only Florida sensitivity and inactive experiment feasibility: `docs/analytics/README.md`. Florida applies only to the pre-marker historical comparison; future Florida traffic stays included. GA Admin currently has zero custom dimensions: action/input_method/cookie_id registration and actual Google receipt remain release prerequisites. BigQuery export availability and SQL execution unverified; absence of historical events isn't absence of use. Next: James reviews local implementation/consent behavior/reporting and baseline test limitations before any push/release.

Review-workspace footprint at close: 34,687 files / 766.35 MiB logical size, including owned dependencies, build/test output and ignored QA/byte-backup evidence; shared Git metadata is not duplicated. Retain until review; no cleanup authorization inferred.

## SCRUM-169 / 141 owner review failed ? hold push/deployment

James reports incorrect base Rigby behavior at http://127.0.0.1:4300/ on reviewed 12138f5. Reproduced actual UI in isolated installed Chrome with normal motion/fresh state: entrance, Play, movement/tricks/biscuit, cookie dance, off, bring-back and reload recovery worked in the tested desktop flow. Comparing unchanged remote main fc0b866 on http://127.0.0.1:4301/; local main is older and not a valid baseline. No confirmed application failure/root cause yet. Requested James's exact trigger/observed vs expected behavior and returning-state context. Do not make speculative product changes or interpret earlier analytics tests as owner acceptance.

No product fix, push, deployment, CT changes or cleanup. Investigation evidence and conditions: docs/analytics/owner-behavior-review.md; ignored tmp/scrum-169-correction/ contains fresh-profile traces/screenshots and baseline source export sharing the existing dependency install. Owner's affected browser data untouched. Existing 4300 server retained; separate 4301 baseline server retained for comparison. Next: obtain/reproduce precise symptom, then fix confirmed cause, add regression coverage and recheck analytics/consent/internal suppression.

Owner clarified second-cookie blue/still after bed/bring-back. Two-hidden-cookie Turn-off/bring-back path animates on both reviewed and main (16 sampled second-reward frames each, advancing WAAPI time/routine tokens). Adding Pause before Turn off reproduces blue/still on both: in-memory paused remains true across off/on, all animations paused at zero. Existing Resume control restarts playback; baseline source has the same pause behavior. Not confirmed as James's state: awaiting bed-control/cookie-control clarification or affected tab's Resume/Pause label. Tool could not inspect affected tab (sandbox helper failed); user data untouched. No product change/fix claim, release hold stays. Conditional evidence added to docs/analytics/owner-behavior-review.md and ignored second-cookie traces.

## SCRUM-141/169 release authorization - November 6

Owner explicitly prioritizes analytics push/deployment once analytics checks pass. Prior pause/bring-back hold is superseded; investigation STOPPED, behavior unchanged, separate SCRUM-170 created. BigQuery/export availability is a reporting limitation, not a runtime/release dependency. No further Rigby investigation for this release.

Merged current origin/main c0bd9ab (today's automatic Scrum Brief only) into release branch, candidate merge b841606. Refreshed checks: 90 focused Angular tests, 8 bootstrap/report Node tests, production build (65 prerenders; 484.88 kB / 123.20 kB estimated transfer) and 12 controlled browser scenarios passed; scoped axe zero, no page errors. Existing SCSS/module warnings and previously reproduced unrelated full-suite failures unchanged. Rigby experiment inactive.

Remaining access blocker at this checkpoint: GA 557271056 still returns zero custom dimensions. Connector supports reads only; browser helper failed twice at sandbox startup; plugin search found no supported GA Admin write capability. Asked owner to create three EVENT-scoped dimensions: Action/action, Input method/input_method, Cookie/cookie_id; verify readback before proceeding under the already-granted release authorization. Do not ask for release approval again. Normal release is Git main -> existing Cloudflare Workers Builds, not an unrelated direct deployment. No push/deployment or live receipt claimed yet. Candidate is otherwise locally validated; preserve ignored QA evidence/workspaces.

## GA setup verified; authorized analytics publication - November 6

Owner completed GA setup and explicitly directed publication/live receipt verification. Connector readback confirms EVENT-scoped customEvent:action (Action), customEvent:input_method (Input method), customEvent:cookie_id (Cookie) on property 557271056. Prior account-access blocker is resolved. Release checks remain green (90 focused + 8 Node + build + 12 controlled browser checks); no runtime code change since that validation. Proceed through normal main/Workers Builds now, then record exact deployed commit/version and controlled live receipt. Experiment inactive; Rigby behavior preserved with SCRUM-170 separate. BigQuery remains reporting-only.

## SCRUM-161 / SCRUM-162 approved resume release - November 6

Isolated branch `feature/scrum-161-resume-release` in `.worktrees/scrum-161-release`, based on released main cc329fd; parent dirty selector and unrelated work preserved. Ported the existing three-choice `/resume` selector; header/retained Hero lead there, custom goes directly to `/thingamajob`. Stable modern URL preserved; comprehensive uses `/assets/resume/d-james-poer-comprehensive.pdf`.

New PDFs come only from the two owner-approved November 6 DOCX files. Word COM stalled; direct OOXML-to-Chrome export preserved prose, source links and explicit page breaks. Two/six pages, every page rendered and inspected; all extracted text equals source after whitespace/bullet normalization, three links each, clean James/site-only metadata. Correct EXL bullet verified. Source/final hashes and maintenance procedure: `docs/resume/`. No private archive/LoT changes, no older PDF substitution.

Production build passed (66 routes; 485.07 kB initial). Required full tests remain blocked by two unchanged authored-studies.spec.ts TS2339 errors. Focused tests (53/53 across four files) and real desktop/mobile download/browser checks pass; actual PDF hashes verified, scoped axe zero, pointer/keyboard events once, direct custom navigation. Existing 12 consent/internal/privacy browser scenarios pass. Public analytics requests were intercepted during local checks. GA identifies general as public-current and comprehensive as public-comprehensive; legacy evaluator follow-up endpoint aggregates static resumes under public-current. Experiment stays inactive; Rigby/Buildometer follow-ups untouched. Owner authorized normal pipeline release after successful scoped checks; production verification follows push.

## SCRUM-141 / SCRUM-169 urgent owner policy correction - November 6

James directs analytics DEFAULT ON: unset preference now enables the initial tag, deferred loader, page views, custom actions and optional follow-up telemetry. This corrects the earlier unapproved default-off behavior. Explicit saved denial still disables all collection across reloads; invalid saved values/read failures remain blocked. Internal-browser marking independently suppresses collection with unset or allowed preference. Cookie Jar Allow / Do not allow controls and 180-day saved preference lifetime remain available; UI/policy copy now states the actual default. No storage reset or conversion of saved denials, no new dependencies, experiment inactive, no Rigby behavior change.

Isolated `fix/scrum-141-169-default-on` at `.worktrees/scrum-141-default-on`, based on deployed e129a84. BOM work is preserved separately and not included. `node --test scripts/analytics-loading.test.mjs scripts/analytics/report.test.mjs`: 9/9. Focused Angular analytics/privacy/evaluator/preferences: 66/66 across six files. Required full tests retain the same two unrelated authored-studies.spec.ts TS2339 errors. Final production build passes 66 prerenders, 485.13 kB / 123.32 kB estimated transfer; existing module-type/Rigby stylesheet warnings. All 13 controlled browser scenarios pass, including unset-default native keyboard SPA action, exactly one view per navigation, persistent denial, mark/unmark, Rigby restoration and payload privacy. Local browser requests fully intercepted; no public analytics. Owner explicitly authorized normal pipeline deploy and controlled live receipt; production receipt follows release.


## SCRUM-171 / 172 / 173 local owner review - November 6

Branch `feature/scrum-171-buildometer`, `.worktrees/scrum-171-buildometer`; integrated deployed main 1172596 after urgent analytics correction. Analytics DEFAULT ON is live at `117259693172aee36e2652b6008f6d0ce6834e79`: fresh unset page views/actions Google 204, one SPA view, saved-denied and internal-marked contexts zero Google requests. SCRUM-141/169 receipts 10359/10360; experiment inactive. No BOM push/deployment authorized.

171: complete 173-issue inventory and item-level reconciliation in `docs/buildometer/reconciliation/2026-11-06/`. James approved the original bounded 184/445 candidate. Appended observation `028df1b7-8f88-4b8a-b2a1-f163a5cfc4d1` at actual `2026-11-06T18:26:46.125Z`: 41.3%, 184 shipped / 445 known / 261 remaining; scope +50, no removals/reestimates. Original header/exclusions/T0 preserved exactly under Git's configured checkout filters. No reconstructed history. Twenty-nine missing estimates and eleven mixed/external/parked membership decisions remain explicit; no guessed zero estimates. Later verified SCRUM-132 composition credit (+3) is separately proposed, outside the originally approved 184 totals. Original production baseline was 152/395, October 19.

172: assisted prepare/apply/release-check reuses existing observe. Exact candidate/ledger/evidence hashes, production-success/ancestry/artifact checks and recorded scope/operational reviews; no automatic Done-to-shipped inference. Repeated unchanged snapshot has exactly the same ledger hash. Explicitly reviewed newer eligible releases can record a real flat observation without fake rebuild/daily points. One bounded data-only follow-up publishes post-release evidence without an endless deploy loop. Commands, owner, failure recovery and actual manual limits: `docs/buildometer/release-reconciliation.md`; named check added to repository release completion guidance.

173: shared visible Progress as of date immediately below percent on home/full dashboard, with shipped/known points. True ledger ISO time plus Eastern human date; Last fetched separate. Newer recorded eligible production activation => stale; absent release provenance => unverified; invalid/missing/zero-known scope => neutral unavailable. No skin redesign, polling, dependency or constant announcements.

Validation: 38 Node BOM/workflow tests, 21 focused Angular tests, production build (66 routes; 485.13 kB / 123.27 kB transfer), desktop/390px home/full agreement, keyboard skin changes and eight scoped axe checks (zero) pass. Four current/old/missing/invalid browser fixtures preserve dates across reloads. No page errors; external requests blocked. Required full tests still stop on two unchanged authored-studies.spec.ts TS2339 errors. Historical tests now explicitly use immutable T0; separate current-ledger/projection regression added. No manual screen-reader or device performance claim.

Working demo: http://127.0.0.1:4371/buildometer and home http://127.0.0.1:4371/ (existing owned loopback server, retained public sources/actual ledger projection, no provider calls or public analytics). Reproduce with `node scripts/buildometer/demo.mjs`; browser/fixture commands alongside it. Inspect home and full view for 41.3%, 184/445 and Nov 6 1:26 PM EST; switch skin/reload and confirm observation stays fixed while Last fetched changes. Review pending estimates/held 132 correction and assisted release procedure before approving any BOM production release. Detailed sanitized validation: reconciliation/2026-11-06/validation.json.

## SCRUM-171 / 172 / 173 release approval - November 6

James explicitly approved BOM push/deployment after local review. Refreshed release checks: 38 Node tests, 21 focused Angular tests and production build (66 routes) passed; current main remains 1172596 and is already merged. Preserve the approved 184/445 (41.3%) snapshot and held estimates/scope/132 correction. Release via normal main/Workers Builds. After verified feature delivery, perform the named reconciliation check; publish at most one bounded data-only follow-up if needed to record the actual verified release. No new scope/estimate credit or synthetic observations are authorized by this operational completion step.

## SCRUM-171 / 172 / 173 verified feature release and bounded data publication

Owner-approved feature release `3fa0cd6b3618ca69dce230b9516c56397ccbef40` succeeded in Workers Builds 128086618735; production deployment `305006bb-4741-4c72-867b-aeb6503b868d`, version `d7ab4d31-da57-4bf6-ba0f-2b1e1ad06448`, at 2026-11-06T18:50:24.766659Z. Live home/API/dashboard agree on 41.3% and 184/445; desktop/mobile scoped axe zero, skin/reload preserve source date, Last fetched changes independently. Internal-marked QA made zero Google requests.

Executed the named post-release workflow against actual successful delivery: strict check correctly reported pending; reviewed candidate had zero membership/point/disposition changes; operator-approved real flat observation appended at actual 2026-11-06T18:51:56.743Z. Strict check now passes. Totals remain 184/445, 261 remaining; no new credit for unestimated BOM stories or held SCRUM-132. Original two observations and exclusions retained. Receipts/candidate/approval: `docs/buildometer/reconciliation/2026-11-06/post-release/`.

Publishing this observation uses the documented single bounded projection-only follow-up. Only ledger/projection/generated summary, release/review evidence and handoff change; no feature/runtime code. It is not another eligible feature release and must not trigger a further observation/deploy loop. Node 38 tests and production build pass after the append. Final follow-up production verification follows this publication.

SCRUM-168 standing directives 10364/10371 read and adopted: all demos/QA start INTERNAL using the existing localStorage marker, before app/tag execution; production visitors remain default-on. Added nonpublic bootstrap and immediate BOM demo-server injection plus runner seeding; no competing cookie. Versioned/root agent guidance now records this and lean validation: reuse successful evidence, no redundant campaigns, next meaningful integration step is validation. Current BOM production release is dbb5cb0; this demo-policy work stays separate from the completed bounded data publication. Next Thingamajob direction is the construction-tape wording correction, not implemented here.

BOM final production publication verified: `dbb5cb04b19eba5aca08898a1ac18519e436e637`, Workers Builds 128088691774, deployment `e0a174fa-379c-4f9e-8146-c185199d142e`, version `f2bfc744-73b8-4dd7-bc22-8c867a4bbce6`, 100%. Live home/API/dashboard agree on 41.3%, 184/445, 261 remaining, observed 2026-11-06T18:51:56.743Z (1:51 PM EST). This was the single classified data-only follow-up; stop the loop, no new observation for this publication. Final SHA/value/date check reused successful feature responsive/accessibility evidence; INTERNAL QA sent zero Google requests. Current local demo automatically marks INTERNAL before first app script, persists on reload, zero Google requests; focused next-step check only. Policy enforcement commit `6cbbb54` is local/separate, not part of deployed dbb5cb0. Both standing rules recorded in shared/root and versioned instructions; retain unestimated/mixed scope/132 decisions.

## SCRUM-47 Lighthouse coffee challenge (Claude)

James approved the design in SCRUM-47, with the trigger in the header only and the verdict as the average of four categories.
- **Drawer:** a lazy `@defer` `<dialog>` side sheet in `src/app/features/coffee/`. A header "Coffee?" button (`aria-haspopup="dialog"`) opens it.
- **Shared rules:** `coffee-contract.ts` holds the URL rules, overall score, verdict and score bands. The browser and the Worker both import it.
- **Worker:** `server/coffee/coffee.ts` serves `POST /api/coffee`.
  - It accepts same-origin JSON only and rejects private, IP, port and credential URLs.
  - It runs PSI on mobile with four categories for both sites in parallel. Google fetches the visitor's site; the Worker never does.
  - Results are edge-cached for 30 minutes per URL, and for 10 minutes for djamespoer.com.
  - The binding `COFFEE_LIMITER` allows 5 requests per 60 s per IP.
  - The response carries scores and the report link only.
- **Analytics:** five `coffee_*` events go through `PublicAnalytics`. `site_host` is validated as a bare hostname.

**Not verified:** live PSI success, because keyless PSI returns 429 for the daily quota. It needs James to run `npx wrangler secret put PAGESPEED_API_KEY`; until then the drawer shows the PSI-unavailable error.

**Verified:**
- Results UI with a stubbed `/api/coffee` response.
- Focus handling, the live region, Esc returning focus to the trigger, and the invalid-URL and PSI-down paths.
- 320px with no overflow; axe shows zero A/AA issues in the default and Rum Runner themes.
- Node coffee tests 5/5, the full `ng test` suite, and `ng build`. The initial bundle is 506 kB against a 501 kB baseline that was already over its 500 kB warning.

GA Admin priming (acceptance criterion 18) still has to happen after release.

## SCRUM-216 coffee drawer: mobile + desktop, solo scan, matchup verdict (Claude)

This follows SCRUM-47.
- **Scans:** every scan now runs PageSpeed Insights mobile and desktop in parallel. A challenge makes 4 calls and a solo scan makes 2.
- **Solo path:** "Just scan djamespoer.com" needs no URL. Entering djamespoer.com or www.djamespoer.com also runs the solo scan.
- **No averages:** the verdict is a head-to-head tally of 8 matchups (4 categories × 2 tests), counting only the matchups where both sides scored. The banner reads "Head-to-head: I won X of 8 · you won Y · Z tied", and the cells carry ▲ or = with a visually hidden "won" or "tie".
- **Layouts:** a wide table shows four scores per row under grouped site headers, using sibling `colgroup`s. Below a results container width of 26rem, it switches to two captioned 3-column tables, one per test, via `@container`.
- **Worker and cache:** a failed test is null in the Worker response, never a zero. Cache keys are `v2/<strategy>`, so old mobile-only entries are never read. A scan counts once against the rate limit.
- **GA:** `coffee_result` now carries the tally and per-test scores (`visitor|james_mobile|desktop_<category>`); `visitor_score`/`james_score` are gone. SCRUM-214 has to register the new metrics.

**Verified:**
- Node coffee tests pass 7/7, the full `ng test` suite passes (473), and `ng build` passes with the drawer SCSS within budget.
- Local `wrangler dev`, with `/api/coffee` stubbed:
  - wide challenge layout;
  - 320px stacked layout with a failed mobile test;
  - solo path.
- Focus and the live region behaved correctly in each case, and axe found zero A/AA violations.

## SCRUM-218 coffee drawer: device-matched scan, wait for Google, Run again (Claude)

James's direction replaces SCRUM-216's "always run all four" behavior.
- **First scan:** it runs only the device's test. `matchMedia('(pointer: coarse) and (max-width: 48rem)')` selects mobile, and anything else gets desktop. The solo scan follows the same rule.
- **API:** `POST /api/coffee` takes `tests`. Tests that weren't requested come back null and are listed in `response.tests`. Older clients that send no tests get both.
- **No cutoff:** the Worker's PSI cap rose from 75 s to 130 s, just above PSI's own 120 s ceiling. Workers have no wall-clock limit while the client is connected. The browser has only a 5-minute safety net, plus Cancel.
- **While waiting:** a timer counts up. From 30 s the copy changes to "Still brewing… Google's taking its time (m:ss)", and the live region announces once at 30 s.
- **Results:** one test shows a three-column table and "<Test> test head-to-head: I won X of 4". All four shows the SCRUM-216 layout with "of 8".
- **Run again:** a native radio fieldset (Mobile, Desktop, All four), defaulting to the test that hasn't run yet.
- **Analytics:** `test_set` is added to submit, solo and result events, plus a new `coffee_retest` event.

**SCRUM-217 root cause** (evidence is in Jira):
- Not the page: 6 local Lighthouse runs against production, 3 mobile and 3 desktop, each finished in 12–16 s with no runtime errors or warnings.
- The failures were our own 75 s abort on PSI calls whose run time varies a lot. Three back-to-back live challenges took 18, 51 and 53 s, and earlier failures ended at exactly 75.2 s.
- djamespoer.com's PSI Performance also swings widely between runs: mobile 97 → 62, desktop 99 → 60.

**Verified:**
- Node coffee tests 9/9, `ng test` 473, and `ng build` with the drawer SCSS within budget.
- Local `wrangler dev`, with `/api/coffee` stubbed:
  - a desktop device sent `tests: ["desktop"]`;
  - the timer switched to "Still brewing" at 30 s;
  - the result was a one-test table with Run again defaulting to Mobile;
  - Run again → All four showed the wide 7-of-8 table;
  - a phone (mobile preset) ran the solo mobile test, with no overflow and zero axe violations.

## SCRUM-218 v2: connection-matched first scan and a test-choice prompt (Claude)

James's answers replace v1's device rule and radio buttons.
- **First scan:** `connectionTest(navigator.connection)` in `coffee-contract.ts` picks the test:
  - `saveData` or `cellular` → mobile;
  - `wifi` or `ethernet` → desktop;
  - otherwise by `effectiveType`: `slow-2g`, `2g` or `3g` → mobile, `4g` → desktop;
  - anything else → null.
- **Unknown connection:** null means the visitor is asked, never guessed for. That's always the case in Safari and Firefox, including every iPhone. The drawer shows "Which Lighthouse test?" with three buttons: Mobile (2 tests), Desktop (2 tests), All four (4 tests). Solo scans show 1/1/2 tests. Each button runs immediately.
- **Run again:** the same three-button prompt, with no default.
- **Analytics:** `test_source` (`connection` | `prompt`) is added to submit, solo and result events, next to `test_set`. SCRUM-214 has to register it.
- **Verified:**
  - Node coffee tests 10/10, including the connection rule; `ng test` 473; `ng build` within budget.
  - Local `wrangler dev`, with `/api/coffee` stubbed:
    - with `navigator.connection` removed, the prompt appeared and nothing was sent;
    - choosing Mobile requested `["mobile"]`;
    - Run again → All four requested both tests and showed the wide 7-of-8 table;
    - a `cellular` connection went straight to the mobile test with no prompt;
    - axe found zero violations.

## SCRUM-220 coffee drawer: exact tested URL and site_url (Claude)

- **Display:** the visitor's site now shows as the exact tested URL (`displayUrl`: host + path + query, no scheme). It appears in the wide table header, the "You = …" key and the banner ("…head-to-head, officepride.com/indianapolis-carmel/ vs djamespoer.com: …").
- **GA:** a new `site_url` parameter (`gaSiteUrl`: host + path, no query, at most 100 characters) goes on `coffee_submitted` (required), `coffee_result`, `coffee_error`, `coffee_retest` and `coffee_book_click`. `site_host` is kept, and the query string never goes to GA.
- **Verified:** Node coffee tests 11/11, `ng test` 476, `ng build`.

SCRUM-220 correction (James): `site_url` now sends the full tested URL, query string included. Only the `#fragment` is dropped, and the scan never sees it anyway. GA applies its own 100-character value limit; we no longer cut, filter or reject anything. `gaSiteUrl` is removed, and `displayUrl` serves both the drawer and GA. Verified: Node coffee tests 11/11, `ng test` 475, `ng build`.

## SCRUM-217 our own coffee scan: root cause and reliability fix (Claude)

**Evidence:** PR #37 added a `coffee_psi` log line per PSI call. A 30-minute production tail with solo scans every 2 minutes showed that PSI's runs of djamespoer.com take 30–125 s and sometimes fail:
- desktop: HTTP 500, "Lighthouse returned error: Something went wrong.", after 48 s;
- mobile: HTTP 524, after 125 s.

One of six fresh scans returned no "Me" scores, which is what James saw. example.org takes about 13 s. Local Lighthouse runs finish in 12–16 s, so the page settles; PSI's runs of it are slow and flaky. The page-weight follow-up is SCRUM-219.

**Fix (Worker):**
- A self run that fails within 70 s retries once.
- Every successful self score is also kept as a 7-day last-good copy in the Cache API, under `v2-last-good/<test>`.
- If a fresh run still fails, the drawer shows the last real PSI score, labelled "My <test> scores were tested <time>…" whenever the score is more than 15 minutes old.

I wasn't allowed to create a new KV namespace, so the last-good copy lives in the per-datacenter Cache API rather than global KV.

**Verified:** Node coffee tests 12/12, including retry and last-good; `ng test` 475; `ng build`.

## SCRUM-219 homepage performance: shaders off the main thread (Claude)

**Evidence:** I CPU-profiled a local production build with source maps (mobile, 4x CPU) and mapped self time per source file over 9.5 s:
- `living-chameleon.ts`: 2,943 ms;
- `sky-preview.ts`: 696 ms;
- `conservatory-motion.ts`: 600 ms;
- Angular core: about 400 ms.

The chameleon pigment and the header-sky clouds are per-pixel CPU shaders, painted 20 times a second on the main thread. Every frame was a long task, so the page never went quiet for Lighthouse. In Lighthouse's network simulation, the homepage also loaded a 183 KB 1000×500 chameleon image, shown at 159 px wide on mobile, and mounted the Shady White Van third-party iframe during first paint.

**Fix, with no design change:**
- Both shaders moved verbatim into kernel modules (`living-chameleon.kernel.ts`, `sky-preview.kernel.ts`). They run in module Web Workers, with transferred frame buffers, one frame in flight at a time, and the same kernel inline as a fallback.
- The chameleon image is now a 640×320 encode (183 → 75 KB). The perch never exceeds about 205 CSS px, so this is visually lossless.
- The homepage SWV slide mounts on the first of: becoming active, the first interaction, or idle 15 s after load. The case-study hero still mounts at once.

**Local Lighthouse 13.5, PSI-equivalent settings, 3 runs each:**
- desktop: 89–92 → 98/98/98;
- mobile: 53–60 → 74–79, with TBT 340–570 → 70–300 ms;
- Accessibility, Best Practices and SEO stay at 100, and CLS ≤ 0.023.

Mobile FCP (about 3 s simulated) is still the limiter.

**Verified:** `ng test` 476; `ng build`. In headless Chrome the chameleon canvas paints and changes frame to frame, and the sky renders.
