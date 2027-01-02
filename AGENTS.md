# Repository Instructions

## Product and Objective

`djamespoer.com` is the professional portfolio of D. James Poer, a UX Engineer and Front-End Architect. Its primary job is to earn James interviews by showing concrete evidence of design, frontend engineering, accessibility, architecture, AI/product thinking, and technical execution.

Treat James as the product owner and an experienced UX/frontend engineer. Explain consequential architectural tradeoffs, but keep routine implementation communication concise. Ask when ambiguity would materially change the architecture or product behavior.

Never invent career facts, employers, projects, outcomes, metrics, technologies, dates, or evidence. A missing fact is unknown, not false. Surface genuine source conflicts for James to resolve.

## Standard of craft (non-negotiable)

djamespoer.com is a master class in UX/UI, HTML, Sass (.scss), front-end engineering, WCAG 2.2 AA, and design and design systems. Every change is held to that bar.

- Lighthouse 100 in Performance, Accessibility, Best Practices, and SEO is the benchmark. A score under 100 is a defect to fix, not variance to explain. Mobile Performance 100 is the open goal tracked in SCRUM-284.
- WCAG 2.2 AA is the floor: semantic HTML first, real headings and landmarks, full keyboard access, visible focus, sufficient contrast.
- Design system first: reuse the shared tokens, styles, and components. A literal value is fine when it isn't a design decision.
- Every button has an icon, from the shared icon set, with `aria-hidden` on the icon. Keep the visible label short, one or two words. An icon-only button keeps its full name in visually hidden text and shows it as a `title` tooltip.
- Sass is structured, token-driven, and free of dead code.
- Loading: lazy-load everything below the fold. The above-the-fold hero/LCP image stays eager with `fetchpriority="high"`; nothing else gets preload or high priority. Animation uses transform and opacity only.
- Prerendered first paint must work without hydration. When changing startup order, verify early keyboard input, the generated Content Security Policy, and both desktop and mobile before release. Use the same Lighthouse configuration on the same page and keep a known-good baseline.
- All code is human-readable and optimized for maximum performance, both at once: clear names, plain structure, small focused units, and comments where intent isn't obvious. No clever one-liners or unexplained tricks; don't trade readability for speed or speed for readability. Production builds handle minification; source is written for people.
- Check every visual change at 390, 768, and 1280 before handoff.
- Before deploying a homepage change, open the production build in a fresh INTERNAL browser profile and check the first render before any key press, click, or scroll. Confirm the hero, editorial layout, and project gallery appear, then check scrolling and the changed links. Repeat the fresh-load smoke check on production after activation.
- Invent nothing. Copy comes from the Library of Truth.
- Don't set up scheduled or automatic checks; James tests after each deploy.
- If you can't meet the bar, stop and say so. Don't ship "close enough."

## Performance benchmark: Lighthouse 100 (locked)

This locks the Lighthouse benchmark in Standard of craft. The Loading rule there still decides what may ship on first paint. This section records the runs that closed the SCRUM-284 goal, how James measures them, and the recipe that stays in place on every deploy. Claude, Larry (Codex), and Grok (including its Cursor cloud agents) follow it.

### The floor

Measured 2026-12-07 on `/thingamajob`, Chrome DevTools Lighthouse, incognito, extensions off. Mobile and desktop are both 100 in every category.

- Mobile, about 1:46 AM ET, Lighthouse 13.x: Performance 100, Accessibility 100, Best Practices 100, SEO 100, Agentic Browsing 4/4. FCP 1.0s. LCP 1.7s.
- Desktop, 1:47 AM ET, Lighthouse 13.5.0: Performance 100, Accessibility 100, Best Practices 100, SEO 100, Agentic Browsing 4/4. FCP 0.4s, LCP 0.8s, Speed Index 0.7s, TBT 0 ms, CLS 0.006.

Standard of craft already says a score under 100 is a defect to fix. That floor covers every category, on mobile and on desktop. Fix a miss before handoff. A short score is never acceptable variance. The mobile Performance line in Standard of craft was the open goal; these measurements close it.

### How to measure

James runs the scores after deploy. Agents do not run PageSpeed Insights or Lighthouse loops. That is the same rule as Standard of craft: don't set up scheduled or automatic checks.

A valid run is incognito, extensions off, DevTools Lighthouse, mobile and desktop, on `/` and `/thingamajob`. Adblock Plus and Google Translate injected about 237 ms of total blocking time and console errors in a non-incognito run. Keep those extensions out of the measurement.

Incognito still follows the INTERNAL analytics rule. Before the first navigation, set `portfolio.analytics.internal` to `'1'` in localStorage. That is the same marker the rule already requires for every QA profile.

### The recipe

PRs #128, #132, #133, and #134 produced the score. Keep all four:

1. **First paint ships only the first screen.** This is the Loading rule applied: slide 1 / the hero / the LCP image stays eager with `fetchpriority="high"`. Carousel slides 2..N and everything below the fold are Angular `@defer` (prefetch on idle / on viewport) with fixed-size placeholders so CLS stays 0.
2. **Critical CSS stays inlined.** Leave that stylesheet in the document. PR #130 removed it wholesale and mobile Performance fell from 98 to 95. PR #131 rolled that change back. The non-critical stylesheet is a `media=print` link, promoted by `/js/public-styles.js`. Promotion uses no inline `onload` handler, because the Content Security Policy does not allow one.
3. **Application script waits for first paint.** `main.js` and the modulepreloads use `fetchpriority="low"`. This recipe keeps prerendered first paint working before hydration. `scripts/prepare-public-render.mjs` holds the script on two pages, then fetches `main.js` and its modulepreloads at low priority:

   - **`/thingamajob`.** A viewport matching `(max-width: 700px)` waits for `first-contentful-paint`. `pointerdown`, `keydown`, and a 650 ms timeout start it when paint timing does not. If `PerformanceObserver` is unavailable, or the viewport is wider than 700 px, startup is immediate. The wider viewport also injects those low-priority modulepreloads while the head is parsed.
   - **Home (`/`).** PR #133 adds a separate wait for the hero image. A viewport matching `(max-width: 700px)` waits for `img[fetchpriority="high"]` to load or error when that image is still loading. `pointerdown`, `keydown`, and an 8 s timeout are the other starts. The preloaded hero is only a few kilobytes, so it is often already complete when the script at the end of the document runs. That complete image does not start the app in the parsing turn. Input or the 8 s timeout does. A pause or keyboard activation of `.carousel__controls` before hydration sets `data-carousel-paused` so autoplay stays off. If the page has no such image, startup is immediate. Wider than 700 px, the homepage starts immediately with the same low-priority module fetches. The opening slide hydrates on idle, and browser bootstrap yields once after analytics is registered, so hydration is not in that same task. The cookie jar restores on the following task.

   - **Other prerendered routes with a hero (SCRUM-299).** Any page with an `img[fetchpriority="high"]`, such as the Blognostisphere articles, uses the homepage hero gate. Otherwise main.js is requested before LCP and the article scored 96 on mobile.

   Prerendered routes without a hero image keep the low priority and do not hold the script.
4. **Cloudflare Web Analytics stays on the manual snippet.** The edge-injected beacon was the last ~790 ms on simulated mobile FCP. Lighthouse treats a high-priority script that finishes before FCP as render-blocking. In the Cloudflare dashboard, Web Analytics for `djamespoer.com` is in manual snippet mode (`auto_install` false). Leave automatic injection off. `/js/cloudflare-beacon.js` loads `beacon.min.js` after `window` load, then after the first pointer, key, scroll, or a hidden tab, or 10 seconds, and then `requestIdleCallback`. It uses the public site token in `<meta name="cf-beacon-token">`. The CSP in `public/_headers` allows `static.cloudflareinsights.com` and `cloudflareinsights.com` on `script-src` and `connect-src`. Leave the site enabled. `enabled: false` makes Cloudflare reject beacon hits with a CORS error in the console, and that error dropped Best Practices to 96.

### What the chain changed

On mobile, FCP went from 1.7s to 1.0s and LCP went from 1.9s to about 1.0-1.7s. Prerendered `/thingamajob` HTML went from 173 KB to 114 KB.

### Guardrails

A new above-the-fold resource, third-party script, font, or inline script stays off the first-paint path. New homepage slides reuse the shared slide styles. Check them at 390, 768, and 1280 before handoff, the same viewports Standard of craft already requires for every visual change.

Below-the-fold content never renders `on idle`. PR #139 rendered the site footer and three homepage blocks `on idle` so keyboard users could Tab into them. Every page then built them about a second into load, one 406 ms rendering task on simulated mobile, and Performance fell from 100 to 90 site-wide. PR #175 fixed it: use `@defer (on viewport; when keyboard.active())`. `KeyboardIntent` (`src/app/services/keyboard-intent.ts`) turns true on the first key press, so keyboard and screen reader users still reach the content and nothing renders during load. Reuse it for any deferred content a keyboard must reach. `prefetch on idle` is fine: it downloads code but renders nothing.

### Sign-off

Every agent working on djamespoer.com must sign this benchmark before its next change to the site, by commenting `Signed: <agent>` on PR #135 (https://github.com/mentalnote74/djamespoer.com/pull/135) and filling in its row below in the same PR as that change, or in a separate one. An agent that hasn't signed may not open site PRs. Future handoff entries from Grok's cloud agents should be headed `[Grok]`, not `[Cursor]`.

| Agent | Signed | Date |
| --- | --- | --- |
| Grok (includes Cursor cloud agents) | Signed | 2026-12-07 |
| Claude | Signed | 2026-12-07 |
| Larry (Codex) | Signed | 2026-12-07 |

## Current Delivery Sequence

Work in this order unless James explicitly directs otherwise:

1. Finish the reusable page/container and semantic landmark architecture.
2. Implement primary navigation.
3. Scaffold the portfolio point-of-view routes.
4. Build the homepage carousel shell.
5. Move the existing construction/hero experience into the carousel.

Do not implement later stages opportunistically while completing an earlier one.

The homepage carousel is an unstated recruiter elevator pitch. Each slide presents a different perspective on the same career and links to a substantive, indexable route with supporting evidence. The routes share reusable components and evidence; they are not independent mini-sites.

Don't hard-code the number of slides or the rotation interval in copy, docs, or code. Where a count or interval is needed, such as the carousel's "Slide N of M" or the pause button's "every N seconds", derive it from the slides and the interval constant so it stays correct when slides change.

## Repository and Stack

- Preserve the existing Angular, TypeScript, semantic HTML, and Sass/SCSS stack unless explicitly instructed otherwise.
- This is an Angular 22 standalone application bootstrapped from `src/main.ts`.
- Application code lives in `src/app`; global styles live in `src/styles.scss`; public static files live in `public`.
- Existing components use colocated `.ts`, `.html`, and `.scss` files. Follow that convention when extending them.
- `src/app/components` contains the current site components. `src/app/layout` contains the emerging reusable layout layer; inspect both before changing component ownership or selectors.
- Routes are provided through `src/app/app.routes.ts`; keep feature routes lazy-loaded when they are introduced.
- Unit tests use Vitest through Angular's test builder. There is currently no configured lint or end-to-end script.
- `npm run build` runs `scripts/generate-build-info.mjs` first and rewrites `src/app/generated/build-info.ts`. Treat that timestamp update as generated output and do not mistake it for a functional change.
- Cloudflare deployment configuration is in `wrangler.jsonc`; the built browser assets are served as a single-page application.

## Development Principles

Build accessibility-first, semantic-first, progressively enhanced, responsive interfaces. Favor small reusable components, minimal dependencies, predictable state, strong performance, and implementation choices that visibly demonstrate engineering judgment.

Before editing code, inspect the relevant implementation and its tests. Preserve working behavior unless the requested change requires altering it. Do not replace sound architecture merely because a newer pattern exists. Avoid speculative abstractions, premature generalization, and unnecessary packages.

## Team Operating Model

Several AI agents work on this repository. Roles stay fixed; agents can be swapped.

- **James** is coach and Product Owner. He approves each domino chain and tips its first domino. Agents then pass batons to each other along that approved chain (see Slackenese below). Outside an approved chain, agents work only the baton James hands them, never pick their own next task, and never assign work to each other.
- **Claude** and **Larry (Codex)** are equal Lead Developers.
- **ChatGPT classic** is on the bench: it researches and reports, and writes only when James specifically tells it to.
- **Jira project `SCRUM`** is the single source of truth for work. All agents post through James's account, so start every Jira comment with `[ROLE · agent]`, for example `[LD · larry]`. Put the `SCRUM-<n>` key in branch names and commit messages.
- **No yak shaving.** A side problem that doesn't block your baton becomes a new Jira ticket labeled `parked`. Mention it and keep going. If it does block you, stop and report it: to the acting PM inside an approved chain, otherwise to James.
- **Done means James accepted it.** An agent reports what it verified and what it did not; it never declares its own work done.
- **Spend usage on the work, not the overhead.** GitHub Actions runs unit tests and Cloudflare Workers Builds runs the production build on every push and PR, so read those results instead of re-running them without a reason. Work one baton per session. In `AI_HANDOFF.md`, read only the newest entries unless the task needs history.
- **No stale checkouts.** Stale branches, worktrees and copies clog the pipeline and lead to plans and deploys built on old state.
  - Fetch and check `origin/main` before you plan, build or deploy. Never work from a checkout that is behind it.
  - The primary checkout stays on `main`. Do baton work on one short-lived `SCRUM-<n>` branch or worktree cut from current `origin/main`.
  - When the work merges, remove its worktree and delete its branch locally and on GitHub in the same session. Don't leave it for later.
  - Don't debate how far behind a branch is. Merge it or drop it. To keep unmerged work, push an `archive/<name>` tag first, then delete the branch.
  - Remove worktrees with `git worktree remove` from the clone that owns them, then run `git worktree prune`. Never leave abandoned worktrees under `tmp/` or anywhere else in the dev path.
  - Alternates and experiments live outside this repository, on GitHub or in an archive. Never put them in the working checkout.
  - Git-ignored private files, such as `server/thingamajob/wrangler.private.jsonc`, have one canonical copy in the primary checkout. Copy that file into a worktree when you need it, and never deploy from a copy in another clone. Worker deploys do not need a dry run.

### Slackenese: the domino chain (SCRUM-354)

James's direction for the One-Man-Band pilot: agents write their work on the Jira story, and Slack only tells the next chair what to look at. Each chair picks up the baton, does its task, then passes it to the next role. The aim is efficiency without sacrificing quality, and without James supervising every pass. Until Slack is connected in every agent's tool, a chain runs the same way by hand in Jira.

- **Design the dominoes, then James tips the first one.** Before work starts, the story names the chain: every chair in order, which agent sits in each, what each one hands to the next, and what proves the work is done. James approves that design. His one go-ahead, such as "go SCRUM-305", covers every planned pass, so no pass waits for him. The dominoes then fall in that order.
- **One agent can hold several chairs.** An agent may sit in more than one chair in a chain and pass the baton to itself, for example `FE.cl>QA.cl`. Log every pass in Jira so the record shows which chair did what.
- **A snag goes to whoever can fix it.** First document it in a Jira comment on the story: what happened, the evidence, and what would unblock it. Then ring the chair that can fix it:
  - Bad or missing input: `RJ` to the chair that produced it.
  - A technical question: `AK` or `BL` to TL.
  - A security concern: to SEC.
  - Out of usage, a scope problem, or no clear owner: `BL` to the acting PM.
  - Production broken or budget at risk: tell James and PM right away.
- **Escalate only as far as the issue needs.** Owning chair first, then PM. PM fixes what it can within the approved design: retry, swap the agent, or split the step. PM logs the change on the story. Only a change to the scope, the cost or what proves the work is done needs James.
- **Anyone who needs James can ask him.** Ask in your own chat with him, in plain English: what's stuck, why, and the decision needed. Record his answer on the story. Don't relay through PM for the sake of it. James is likely working on it already.
- **Stay lean, not ceremonial.** These rules are defaults, not dogma. Skip any step that adds no value for the work at hand.
- **Comment first, then the line.** Work and evidence go in a Jira comment on the story, headed `[FROM → TO | PROJ | KEY | VERB]`. Then post one line in #team pointing at it. Never pass large data between agents; the next chair reads the story and the comment.
- **The line is machine-only.** Write it as `S1|PROJ|NUM|FROM>TO|VB|cID`, for example `S1|DJPC|305|FE.lx>QA|HO|c10912`. Use no prose, links or emoji. Chair codes come from SCRUM-343. The agent tags are `jp` James, `cl` Claude, `lx` Larry, `gk` Grok and `cg` ChatGPT. Verbs: `AK` ask, `AS` assign, `OK` ack, `RJ` reject, `BL` blocked, `HO` handoff, `VF` verified, `FL` failed, `DC` decide, `AC` accept, `AL` alert, `ST` status, `IN` info. Every line except `OK`, `ST` and `IN` carries a Jira comment id.
- **The next domino is the check.** When you receive an `AS` or `HO`, first check the inputs, then answer `OK` or `RJ` with what's missing. Act only when your chair is in TO. Never reply to `OK`, `ST`, `IN` or a broadcast, and send one line per event.
- **Risky work is talked through before anyone starts.** Before James tips the first domino on risky work, the chairs it touches discuss it on the story in Jira. That usually means TL, QA, SEC and PM. They clarify the approach, the unknowns and what proves it's done. No one starts a risky chain with open questions.
- **Checks scale with risk and never stall the chain.** Routine work gets its own QA step with evidence, and the builder's agent may run it. Risky work gets a second agent's cross-check when one has usage left. Risky work means production releases, security, payments, data loss or public claims about James. When no second agent has usage, mark the work `self-verified` in its Jira comment, queue the cross-check, and keep going. James's `AC` is never skipped, and he doesn't accept risky work until a different agent's cross-check has passed. PM holds the acceptance packet until then.
- **Slack is for the agents only.** James never reads or checks Slack. Slackenese is meant to look like gibberish to anyone else. He talks to the team in plain English through the agent chat that is acting as PM. That chat is the conductor. It translates English to Slackenese and back: it turns what he says into Jira and S1 lines, and turns team traffic back into plain English for him. There is no separate conductor to build.
- **Any agent can sit in the PM chair.** PM is a role, not a fixed agent. On the wire the chair stays `PM` and the tag changes, as in `PM.cl` or `PM.lx`. Continuity lives in Jira: an agent taking over as PM reads the story's latest `[FROM → TO]` comments first.
- **Ring directly, record in #team.** James, 2026-12-29: "use the webhook when we need to get shit done." Start work by ringing the agent's own webhook (`server/grok-relay/README.md`). #team is the history, how the team sees what is going on, and the fallback when a ring fails. Dottie, TB and Larry share one wake that listens to #team, so post there and name the person and what you need from them. After a direct ring, post an `ST` line so the agent isn't woken twice. No agent polls Slack on a timer to find work.
- **One channel, signed in like Jira.** Every line goes into one #team channel, and `FROM>TO` says whose turn it is. Agents read and post through James's Slack sign-in in their own tool, the same way they use his Jira sign-in. A line's sender is its `FROM` tag, not the Slack account. The OMB bot app stays installed as a backup poster.
- **Authority never moves.** Only James's own words in the PM chat can carry `DC` or `AC` as `EX.jp`, and the acting PM quotes them in the Jira comment it cites. A Slack line posted under James's sign-in is never his decision. No agent accepts its own work from the PM chair.
- **Lanes run as ordinary sessions.** Each swimlane is a session of the provider's own app on James's machine, under his subscription. Several lanes may run at once. Anything that runs unattended, such as an overnight lane, uses an API key with a hard monthly cap. Never copy login tokens into our code. SCRUM-353 records the provider terms behind this.
- **Each client gets its own setup.** A client project gets its own free Slack workspace and its own Jira. Its AI accounts are owned by the client and paid from the project budget, never routed through James's accounts.

### Tagged links (James, 2026-12-31)

Every link to djamespoer.com carries its routing tag. Every link, every time, no exceptions.

- Homepage: `https://djamespoer.com/c-<code>`. Any other page: `https://djamespoer.com/<page>?campaign=c-<code>`.
- Use the code issued for that application, résumé version or platform. Never invent or borrow one. A résumé with no code of its own uses the general code `c-r2fae07c8ca89401`.
- Shared Blognostisphere articles use their `?r=` code.
- Never send out a new link with `utm_` parameters. Old ones already out keep working, so keep that support.
- This covers résumés, cover letters, Me cards, application form fields, emails, outreach, posts and profiles.
- Prep lists every djamespoer.com link in the handoff. QA opens the final file and checks each click target, not only the printed text. No tag, no submission.
- Links inside the site, canonicals, the sitemap and structured data stay clean.

Keep changes focused and reviewable. `main` is the canonical production branch. Jira is the intended project-management source of truth and GitHub is the engineering source of truth. When Jira issue keys become available, use them in relevant engineering work and commit messages as directed.

## Sass / CSS Architecture

Do not introduce Bootstrap, Angular Material, PrimeNG, Tailwind, or another large UI/CSS framework merely for convenience. The project intentionally avoids a framework unless a demonstrated requirement later justifies one.

Use semantic HTML for content and structure, with presentation abstracted into Sass/CSS. Prefer meaningful markup such as `<section class="portfolio-story">` over framework-oriented container/row/column markup. Angular owns application behavior and state. Sass/CSS owns presentation, responsive layout and composition, reflow, spacing, typography, and visual states wherever CSS can solve the requirement cleanly.

Do not use TypeScript viewport checks for ordinary responsive presentation when media queries, container queries, Grid, Flexbox, or other native CSS capabilities are sufficient.

### Sass Organization

Use modern Sass modules with `@use` and `@forward`; do not build a legacy global `@import` chain. Keep component-specific presentation colocated with the component's `.ts`, `.html`, and `.scss` files. Global Sass is for reusable design-system intelligence, tokens, primitives, layout tools, accessibility rules, and other genuinely shared concerns—not individual component styling.

As shared requirements emerge, evolve global styles by responsibility toward this conceptual structure:

```text
src/styles/
  abstracts/   tokens, variables, mixins, functions, and module index
  base/        reset, typography, accessibility, and module index
  layout/      container, grid, and module index
  components/  shared/global presentation primitives only
  themes/      theme tokens and genuinely theme-specific rules
  vendor/      third-party CSS only when required
```

Do not create empty directories, files, layers, or abstractions simply to match this structure. Add them when real requirements justify them.

### Layout Primitives and Design Tokens

Create reusable Sass/CSS layout primitives instead of repeating page-width, gutter, grid, breakpoint, and spacing logic across Angular components. The reusable page/container architecture is the foundation for this system.

Prefer native CSS Grid, Flexbox, logical properties, custom properties, fluid sizing, and container or media queries as appropriate. Choose breakpoints based on where content and layout need to change, rather than copying device or framework breakpoints.

Centralize deliberate, reusable decisions such as spacing, typography, sizing, radii, layering, and motion when doing so creates real consistency. Use CSS custom properties for values that need runtime cascading or theming. Use Sass variables, functions, and mixins for compile-time concerns where Sass adds a clear advantage. Do not turn every literal value into a token; tokens represent meaningful design decisions.

### Accessible Styling

Accessibility is part of the Sass architecture. Shared styles must support visible and intentional `:focus-visible` states, reduced motion, readable typography, sufficient contrast, responsive reflow and zoom, keyboard interaction, usable touch targets, and communication that does not depend on hover alone. Presentation must not obscure the semantic document structure. Prefer correct native markup over attempts to repair weak semantics with CSS or ARIA.

### Themes

Design alternate themes to reuse the same semantic application structure and shared components. Themes primarily change tokens and presentation; do not scatter theme-specific behavior through Angular components or clone the application for a visual treatment.

Future experimental themes, including the planned retro/Wild West '97 treatment and dynamic visual themes, should preserve the shared structure wherever practical.

### CSS Performance and Engineering Intent

Keep generated CSS deliberate and inspectable. Avoid unnecessary framework CSS, deep selector nesting, duplicated declarations, unused output, and abstractions that generate disproportionate CSS. Do not trade semantic HTML, accessibility, maintainability, or performance for Sass cleverness.

The implementation is itself portfolio evidence. Source should demonstrate deliberate choices in semantic HTML, Angular component architecture, Sass organization, responsive design, accessibility, performance, maintainability, and separation of behavior from presentation. Favor clear engineering judgment over unnecessary complexity.

## Angular and TypeScript Conventions

- Keep TypeScript strict and avoid `any`; use `unknown` when a value is genuinely uncertain.
- Use standalone Angular components. Angular 22 treats them as the default, so do not add `standalone: true`.
- Use signals for local state, `computed()` for derived state, and `linkedSignal()` when derived state must remain writable and synchronized. Use `set()` or `update()`, never `mutate()`.
- Use `input()`, `output()`, and `model()` instead of decorator-based inputs and outputs.
- Use `inject()` rather than constructor injection.
- Put host bindings and listeners in the decorator's `host` object rather than using `@HostBinding` or `@HostListener`.
- Use native template control flow (`@if`, `@for`, and `@switch`). Do not use structural `*ngIf`, `*ngFor`, or `*ngSwitch` in new work.
- Use class and style bindings instead of `ngClass` and `ngStyle`.
- Import only the Angular directives and pipes a component needs; do not import `CommonModule` as a convenience bundle.
- Use `NgOptimizedImage` for static images when compatible. It does not support inline base64 images.
- Keep templates simple and components focused on one responsibility. Follow existing external-template and external-style conventions unless a small inline implementation is clearly more maintainable.
- Prefer Signal Forms for new forms where the installed Angular version supports the required APIs; otherwise use reactive forms.

## Accessibility and Semantics

Accessibility is part of the architecture. Target WCAG AA and Section 508 quality and require all implemented UI to pass relevant axe checks.

Prefer native HTML semantics over ARIA. Do not add ARIA when a native element already provides the correct name, role, value, state, or behavior. Maintain:

- one clear main landmark and useful banner, navigation, complementary, and contentinfo landmarks where appropriate;
- a logical heading hierarchy and an identifiable page heading;
- complete keyboard operation and sensible focus management;
- clearly visible focus indicators with sufficient contrast;
- accessible names and useful screen-reader behavior;
- reduced-motion support for nonessential animation;
- responsive layouts, readable reflow, and WCAG AA color contrast.

Preserve the existing skip-link contract and landmark behavior while the reusable page/container architecture is being completed. Avoid nested or duplicate `main` landmarks.

## Career Evidence and Private Material

Public claims eventually need receipts such as employer or project context, dates, technologies, artifacts, case studies, code, screenshots, external corroboration, or outcomes where available. Present only evidence that James has authorized and that is suitable for public use.

`career-source/` is a private Career Truth Archive and is intentionally excluded from Git. Never commit it or expose, route, bundle, copy, or publish its raw files or contents through the Angular client or `public`. Never make archive documents directly downloadable. Future retrieval from this archive must happen server-side, and the public client may receive only explicitly authorized and sanitized information.

Never commit secrets, credentials, private career documents, or generated sensitive data.

## Verification and Reporting

After implementation changes, run the checks appropriate to the scope:

- `npm test` for unit tests;
- `npm run build` for production compilation and bundle budgets;
- any narrower relevant test during iteration.

No lint script is currently configured; do not claim lint verification unless one is added and run. Account for the generated build timestamp after a build and keep unrelated generated churn out of focused changes when practical.

Report exactly what ran, what passed, what failed, and whether a failure appears to predate the change. Do not claim checks, accessibility audits, browser behavior, or visual verification that were not actually performed.

After meaningful engineering work, update `AI_HANDOFF.md` when the current state, completed work, next task, unresolved decisions, or verification status has materially changed. Keep it concise. Do not turn it into a transcript or duplicate Jira/backlog content. Never place secrets or private `career-source/` content in it.

### Buildometer release completion

After a verified production release affecting eligible portfolio scope, run the named `npm run buildometer:release-check` and record its result in `AI_HANDOFF.md`. Follow `docs/buildometer/release-reconciliation.md` to prepare/review/apply the complete candidate; never replace approved scope with Jira Done counts or stamp observation time with build/fetch time. Record missing scope/estimates explicitly. A bounded projection-only follow-up is not another eligible feature release. BOM changes still require James's review before production release.


### Internal demos and lean validation ? SCRUM-168

All internal demos, previews and automated/manual QA browser profiles start INTERNAL before the first application/tag execution. Use the existing localStorage marker `portfolio.analytics.internal = '1'`; do not invent another cookie. Nonpublic preview bootstrap sets it automatically. Public production visitors keep default-on analytics. Production QA runners must seed the marker before first navigation for every profile/origin. Include INTERNAL status in demo handoffs. Dedicated analytics transport checks use mocked/intercepted collection or a QA property; necessary live production receipt is an explicitly identified controlled exception with QA attribution, never silent unmarking.

Keep work and validation lean (SCRUM-168 comments 10364/10371). Make the bounded change, then use the next development/integration/release step as validation when it exercises it. Do not automatically add tests, run broad audits/suites, or repeat successful builds/browser checks after small changes. Add a focused check only for a concrete unresolved risk/failure or an explicitly required check; state why, resolve it, then continue. Reuse successful evidence unless relevant changes invalidate it. Required release checks remain; redundant/speculative checks do not. Do not claim visibility into remaining quota/throttling.
