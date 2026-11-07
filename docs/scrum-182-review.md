# SCRUM-182 local review

From `C:\Dev\djamespoer.com\.worktrees\scrum-171-buildometer`, keep two terminals running:

```powershell
node scripts/review/swv-demo.mjs
```

```powershell
npm run demo:morning
```

Open http://127.0.0.1:4379/. Both servers mark the browser INTERNAL before application initialization. The paired SWV server on 4382 serves the isolated sibling `scrum-182-swv` checkout; its existing dependencies are junctioned, with no install. It blocks analytics and the development poster-write endpoint. Do not launch the dirty SWV root.

Inspect:

1. Reload Home: Conservatory artwork assembles as image layers finish decoding. Existing motion and carousel controls remain. Only Buildometer, Thingamajob, IPS and EXL are excluded from the homepage rotation.
2. Scroll through four proof pieces: architecture, inclusive UX, van showroom and Creative Town. Each has one native link, a distinct visual treatment and a clear destination. Test Tab/Enter and touch/pointer around the card edges.
3. Check the AI bridge, three writing links and small Buildometer/journal. Buildometer retains 41.3% and its observation/freshness disclosure. Thingamajob and the deployment grid are absent from Home; their routes/data remain.
4. Let the SWV slide appear while Home is partly scrolled. Its internal target remains aligned without moving Home. The public child site still needs the paired fix released; this demo uses the isolated corrected child.
5. Compare themes using the local top review controls; check narrow width, zoom and reduced motion. No Lighthouse score has been claimed.

Repeat focused checks while both servers run:

```powershell
node scripts/review/check-home182.mjs
node scripts/review/check-embed-scroll.mjs
```

Evidence is written to ignored `tmp/scrum-182-visual`. Requires the already installed Chrome and Puppeteer/axe dependencies. Tests include controlled failed image, reload, theme contrast, whole-card pointer/keyboard navigation, cross-origin iframe resizing, parent focus and scroll. No production analytics or remote writes are involved.

Main source branch: `feature/scrum-182-show-the-work`. Paired SWV branch/commit: `fix/scrum-182-embed-scroll` / `e8a5250`. Both remain unpublished pending James's visual review. Production remains `2d624c0`.
