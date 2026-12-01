# Rigby cookie blues

One celebration per newly collected cookie. Rigby eats, hulks into his own blue shaggy form (a cookie-loving nod, still Rigby: floppy ears, cream muzzle, no other character's likeness), snaps on dark angular sunglasses, breakdances, then deflates back to orange. It does not loop the thirteen flavors.

## Size

The greeting sprite box is 128px. The introduction pose uses `transform: scale(1.4)` on desktop and mobile. Mobile only reduces the temporary kiss zoom (`--kiss-zoom`), not that settled size. The dance stage is the same rendered size: `calc(128px * 1.4)` (179.2px). The atlas cells are 384px, just over 2× that stage, so a 2× display has enough pixels. `image-rendering: pixelated`.

## Atlas

Built by `node scripts/rigby/build-cookie-blues.mjs` (SCRUM-227). Every pose comes from Rigby's own painted 64px sprite (`tricks-v1.webp`). The script recolors it blue, widens it into a V-taper, adds textured muscle arms, shades, googly eyes and the cookie, and rotates the torso and legs at source size for the breakdance moves. Nearest-neighbor upscaling keeps it pixel art. Lossless WebP, transparent.

- `public/assets/rigby/cookie-blues-v1.webp` — 3072×1536, thirty-two 384px cells, 104,672 bytes, SHA-256 `0d2bd0c4236f8b84e37b561df44b07889144e3004892fe57e0ffe2ed0c10fb23`.
- `public/assets/rigby/cookie-blues-mask-v1.webp` — fur matte, 12,392 bytes, SHA-256 `c3d8a585f869ad33f2c47787dfaa136b432ef0b510bdd559a630fb24a894cef4`. Sunglasses, muzzle, eyes, tongue, and cookie stay unpatterned. Together 117,064 bytes.

Cells, reading order: eat, bite, swell, swell again, shades snapping on, upright hulk, double-biceps flex (the reduced-motion still), flex lean, toprock left, toprock right, toprock arms out, drop, three six-step phases, two windmills, backspin, headspin, baby freeze, airchair, freeze, three crumb-spaz frames, cool crossed arms, cool point, power pose, deflate, shades on the ground, orange, pant.

The routine steps through that story in 6400ms. Flavor holds windmill, headspin, airchair, or the first spaz longer. Shag, tartan, paisley, and argyle each take a solid slice of the blue section at high opacity, with a sheen and sparkles.

The previous `dance-poses-v1.webp` circus atlas is retired.

## Playback

`CookieHuntService.collect` stores `pendingDance` until `RigbyGuide` claims it, including when the guide's idle chunk was not subscribed yet. Duplicates, restores, and restart do not arm a dance. Restart clears a pending one.

The guide plays only in whitespace that fits the whole 179.2px stage (`companionSpace`). If nothing is clear, the picture is skipped and the existing `role="status"` collection announcement still fires. There is no center-of-page fallback over content.

The routine is 6400ms. Flavor changes the pattern ink and which breakdance pose is held (windmill, headspin, airchair, or spaz). Poses step with `steps(1, end)` on `transform` only. Nothing rotates the bitmap with interpolation. Pattern layers (shag, plaid, paisley, argyle) and the sheen use opacity and transform, masked to the fur. `nom nom nom...` and `COOKIE!!!` sit outside the `scaleX` facing flip.

Scroll, route change, Escape (unless typing in a field), a failed atlas, or the manual trick/feed controls end it. A `main` resize or window resize does not. Pause suspends the clock. Reduced motion shows the blue muscle still for 1600ms, then returns to ordinary Rigby. Forced colors hide the bitmap and show a Canvas/CanvasText fallback.

A keyboard-only Pause/Resume control uses the `slide-motion-control` focus pattern: clipped until `:focus-visible`. The dance host is `aria-hidden`. The collection status carries the reward. `rigby_cookie` collected/fed, `rigby_play`, and `rigby_encounter` are unchanged. No per-frame events.

The atlas and mask are referenced only by the deferred dance component, which renders after a collection. No preload and no `fetchpriority`.
