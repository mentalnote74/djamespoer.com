# Rigby cookie blues

One celebration per newly collected cookie. Rigby eats, hulks into his own blue shaggy form (a cookie-loving nod, still Rigby: floppy ears, cream muzzle, no other character's likeness), snaps on dark angular sunglasses, breakdances, then deflates back to orange. It does not loop the thirteen flavors.

## Size

The greeting sprite box is 128px. The introduction pose uses `transform: scale(1.4)` on desktop and mobile. Mobile only reduces the temporary kiss zoom (`--kiss-zoom`), not that settled size. The dance stage is the same rendered size: `calc(128px * 1.4)` (179.2px). The atlas cells are 384px, just over 2× that stage, so a 2× display has enough pixels. `image-rendering: pixelated`.

## Atlas

Built by `node scripts/rigby/build-cookie-blues.mjs`. Original pixel drawing in that script. Lossless WebP, transparent.

- `public/assets/rigby/cookie-blues-v1.webp` — 1536×1536, sixteen 384px cells, 10,288 bytes, SHA-256 `e1e7445d137f2e16a14ca9975bdc0838fd0f60e845ad9ec6d4875d9d4015bdd1`.
- `public/assets/rigby/cookie-blues-mask-v1.webp` — fur matte, 2,290 bytes, SHA-256 `17530ab83a2caad52b89f4ee798a9eed67c0b774f3a33e2e9c4970526c8b45cc`. Sunglasses, muzzle, eyes, and cookie stay unpatterned. Together 12,578 bytes.

Cells, reading order: eat, bite, swell, sunglasses snapping on, blue muscle (the reduced-motion still), toprock left, footwork, turtle, freeze, flex, crumb frenzy, crumb frenzy opposite, cool pose, toprock right, deflate, orange.

The previous `dance-poses-v1.webp` circus atlas is retired.

## Playback

`CookieHuntService.collect` stores `pendingDance` until `RigbyGuide` claims it, including when the guide's idle chunk was not subscribed yet. Duplicates, restores, and restart do not arm a dance. Restart clears a pending one.

The guide plays only in whitespace that fits the whole 179.2px stage (`companionSpace`). If nothing is clear, the picture is skipped and the existing `role="status"` collection announcement still fires. There is no center-of-page fallback over content.

The routine is 6400ms. Flavor changes the pattern ink and which breakdance pose is held (turtle, freeze, flex, or frenzy). Poses step with `steps(1, end)` on `transform` only. Nothing rotates the bitmap with interpolation. Pattern layers (shag, plaid, paisley, polka, argyle) and the sheen use opacity and transform, masked to the fur. `nom nom nom...` and `COOKIE!!!` sit outside the `scaleX` facing flip.

Scroll, route change, Escape (unless typing in a field), a failed atlas, or the manual trick/feed controls end it. A `main` resize or window resize does not. Pause suspends the clock. Reduced motion shows the blue muscle still for 1600ms, then returns to ordinary Rigby. Forced colors hide the bitmap and show a Canvas/CanvasText fallback.

A keyboard-only Pause/Resume control uses the `slide-motion-control` focus pattern: clipped until `:focus-visible`. The dance host is `aria-hidden`. The collection status carries the reward. `rigby_cookie` collected/fed, `rigby_play`, and `rigby_encounter` are unchanged. No per-frame events.

The atlas and mask are referenced only by the deferred dance component, which renders after a collection. No preload and no `fetchpriority`.
