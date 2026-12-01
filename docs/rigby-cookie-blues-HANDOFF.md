# Rigby cookie blues — art redo handoff

Branch `cursor/rigby-cookie-blues-c783`. PR https://github.com/mentalnote74/djamespoer.com/pull/54. **Do not merge.** James deploys only when he says so.

Usage can run out at any moment. Read this file, then `git status`. Uncommitted working-tree art is not on the branch until a later commit says it is.

## James's vision (checklist)

Original homage. Not a copy of a copyrighted character, logo, or likeness.

- Epic. Rigby hulks out into a blue cookie-crazed monster.
- Cookie-monster nod: shaggy blue fur, googly-eyed cookie frenzy, spazzing out. Still Rigby (floppy ears, cream muzzle, doodle head).
- Popeye-eats-spinach nod: he gets BIG, with huge bulging muscles, massive forearms and biceps, and a big chest. Not a sailor, no pipe, no hat.
- Blues shimmer and shine and change from shag to plaid to paisley and more. The cookie blues are visually obvious.
- Less flips. More breakdancing.
- Dark wayfarer sunglasses (generic angular shades, no brand mark).
- Display size = greeting introduction size: sprite box 128px, introduction pose `scale(1.4)`, so the stage is `calc(128px * 1.4)` ≈ 179.2px on desktop and mobile. Mobile only changes the temporary kiss zoom.
- Enough intrinsic resolution, about 2× that stage.
- Real distinct silhouettes, not one pose recolored:
  - standing upright hulk with a V-taper
  - flexing double-biceps
  - toprock steps
  - six-step footwork on the hands
  - windmill / backspin positions
  - headspin
  - baby freeze / airchair
  - crumb-spaz frenzy with wild eyes
  - final cool B-boy pose with shades and crossed arms
- Transformation visibly swells in stages: pecs and arms pop, fur bursts shaggy blue, shades snap on.
- Patterns are bold and readable at the greeting size: large-scale shag, obvious tartan plaid, clear paisley motifs, argyle, plus a moving sheen/sparkle. They cycle visibly during the dance.
- Reduced-motion still = the best buff blue shades frame, then done.
- Lazy atlas only after a collection. No preload, no fetchpriority. CLS 0. Animation is transform and opacity only. Poses are stepped (`steps(1, end)`), never an interpolated rotation of the bitmap.
- Aim under about 150KB total for the lazy images.
- WCAG 2.2 AA. Lighthouse must stay 100 in all four categories. **Agents do not run Lighthouse.** James tests that.

## What PR #54 already does (keep)

Do not throw this infrastructure away while redoing the art.

- One routine per new cookie, 6400ms, then stop. No 13-flavor loop.
- `CookieHuntService.pendingDance` survives a late guide subscribe. Restart clears it. `fed` only if a picture was actually placed.
- Clear space only (`danceEnvelope()` / `companionSpace`). No center fallback over content. Skip the picture and keep the `role="status"` announcement.
- Escape skips unless focus is in a text field. Keyboard Pause/Resume uses `button.slide-motion-control` (clipped until `:focus-visible`). Scroll and navigation cancel. `main` resize and window resize do not.
- Dance host is `aria-hidden`. Bubble text (`nom nom nom...`, `COOKIE!!!`) is outside the `scaleX` facing flip.
- Reduced motion holds a still pose (`REDUCED_HOLD` 1600ms) then `danceFinished` ends it. Forced colors hide the bitmap and show a Canvas/CanvasText fallback.
- Component is `@defer (when dance())` inside the idle guide. Atlas URL is only in the dance template. `loading="lazy"`, `decoding="async"`, width and height set, no `fetchpriority`.
- Analytics unchanged: `rigby_cookie` collected/fed, `rigby_play`, `rigby_encounter`. No per-frame events.
- Tests in `rigby-dances.spec.ts`, `rigby-guide.spec.ts`, `cookie-hunt.spec.ts`.

## What James rejected, and why

He rejected the art on PR #54 hard ("this looks terrible"). The committed atlas `cookie-blues-v1.webp` (10,288 bytes, 4×4 of 384px cells, source 64px ellipses) is that rejection:

- Almost every frame is the same chubby sitting pose, recolored.
- No readable muscles.
- No breakdancing silhouettes.
- Pattern overlays are faint speckles (1–2px stripes, opacity about 0.35–0.55).
- It looks cheap next to `behaviors.webp` and `tricks-v1.webp`.

The player that ships that sheet assumes a **4 column** grid (`pose % 4`, CSS `var(--dance) * 4`, img 1536×1536). Any new grid must change those three together.

## Art plan

- Study `public/assets/rigby/behaviors.webp` and `tricks-v1.webp` (and the greeting, which shows those sheets at 128px × 1.4). Match his floppy ears, cream muzzle, dark eyes, pink tongue, and fur shading. This sheet is the showpiece, so it has to be better than the ellipse pass, not a different species.
- **32 cells, 8 columns × 4 rows.** Source grid 96×96, nearest-neighbor to **384px** cells (about 2.14× the 179.2px stage). Atlas **3072×1536**.
- Frame order (index = row-major):

  0 eat, 1 bite, 2 swell, 3 swell-2, 4 shades snapping, 5 upright V-taper hulk, 6 double-biceps flex (**reduced-motion still**), 7 flex variant, 8 toprock L, 9 toprock R, 10 toprock arms out, 11 drop to the floor, 12 six-step A, 13 six-step B, 14 six-step C, 15 windmill, 16 windmill 2, 17 backspin, 18 headspin, 19 baby freeze, 20 airchair, 21 freeze, 22 spaz, 23 spaz 2, 24 spaz 3 (wild eyes, shades off so the eyes read), 25 cool crossed arms, 26 cool point, 27 fists-on-hips power, 28 deflate, 29 shades on the ground, 30 orange, 31 pant.

- Orange frames stay small in the cell. Blue frames fill it, so the swell reads without CSS scale animation.
- Fur mask is a second lossless WebP, same grid, white only on fur pixels. Muzzle, shades, eyes, tongue, cookie, crumbs stay unpatterned.
- Patterns stay CSS on that mask (no filter animation): large shag tufts, tartan plaid, paisley motifs big enough to name, argyle diamonds, plus a sheen translated across the cell. Opacity near 0.9, one pattern fully visible at a time, cycling across the blue section of the 6400ms routine. Sparkle is extra opacity/transform dots, not a filter.
- Generator (canonical, keep it in git): `tools/rigby-art/build-cookie-blues.mjs`. It writes `public/assets/rigby/cookie-blues-v1.webp` and `cookie-blues-mask-v1.webp`. Run from the repo root with `node tools/rigby-art/build-cookie-blues.mjs` (uses `sharp`, already in the tree). `scripts/rigby/build-cookie-blues.mjs` should be the same script or a pointer, not a second design.
- After the grid changes, update `rigby-dances.ts` (`FRAME_COUNT`, `ATLAS_COLS`, `ATLAS_ROWS`, `STILL_POSE`, beats, nom/cheer pose sets), `rigby-dance.ts` (column count in the translate), `rigby-dance.scss` (`--cols` / `--rows`), `rigby-dance.html` (intrinsic width/height), and `rigby-dances.spec.ts`. Do not leave the player on `% 4`.

## Current status

- **Pushed after the art-redo commits:** 32-frame atlas (3072×1536, 28,942 + 1,694 bytes), player wired to 8×4, bold shag/plaid/paisley/argyle cycle, sheen and sparkles. Reduced-motion still is frame 6 (double-biceps flex in shades). Generator: `tools/rigby-art/build-cookie-blues.mjs`.
- James has **not** accepted the art. Not merged.
- Honest gaps still true after the muscle/cream/wayfarer pass: fur is curled highlights on disc limbs, not the painted ringlets in `tricks-v1.webp`. The V-taper reads as a big shoulder and narrower waist, not a bodybuilder cut. Wayfarers read as a dark angular bar. Breakdance silhouettes (windmill, headspin, six-step, spaz, flex) are distinct. If James still hates the craft, the next agent redraws inside the same generator and reruns it. Do not go back to the ellipse blob.

## Exact next steps

Waiting on James. Do not merge.

The 8×4 atlas, bold pattern cycle, contact sheet, filmstrip, and webm are done for this pass. Cookie-hunt tests were 24/24. No Lighthouse run.

If he rejects the craft again, redraw inside `tools/rigby-art/build-cookie-blues.mjs` and rerun it. Keep the 8×4 player. The fur is still disc limbs with curl highlights, not the ringlets in `tricks-v1.webp`. Shag currently reads as bold diagonal stripes, plaid as thick bars, paisley as large teardrop blobs. Muscles read as rounded masses and a double-biceps pose, not a cut physique. Wayfarers read as a dark angular bar. Breakdance silhouettes (windmill, headspin, six-step, spaz, flex) are distinct, and the dog grows from a small orange frame to a big blue one and back.

## Rules

- Lighthouse 100 in all four categories is required and **untested by agents**. James runs it.
- Atlas and mask load only after a collection. No preload. No `fetchpriority`. No eager image.
- Width and height set. The dance is `position: fixed` inside a reserved box. CLS 0.
- Animate transform and opacity only. Step the sprite sheet. Do not interpolate a rotation of the pixel art. Do not animate filters.
- WCAG 2.2 AA. Decorative dance stays `aria-hidden`. The existing status announcement carries the reward.
- No merge, no deploy, until James says so.
