# Rigby cookie blues

One celebration per newly collected cookie. Rigby eats the cookie, swells into blue Rigby (a cookie-loving nod, still Rigby: floppy ears, cream muzzle, no other character's likeness), the wayfarers snap on, and he breakdances around the page until the visitor scrolls. Then he deflates back to orange.

## Art

Only Rigby's painted sprites: `behaviors.webp` and `tricks-v1.webp`. No redrawn or upscaled art.

`public/assets/rigby/cookie-blues-v2.webp` is built by `node scripts/rigby/build-cookie-blues.mjs` from those two sheets. It is a 4×4 sheet of 64px cells, lossless, about 62 KB. The script recolors only his orange fur to blue. His cream muzzle, pink tongue, black nose and eyes keep their colors. It sets dark wayfarers on his eyes in every frame that wears them, so the shades stay on his face through every spin. Cell order matches `BLUES_CELLS` in `rigby-dances.ts`.

Orange and blue are two stacked layers. The swell and deflate step the blue layer's opacity, so he never passes through another hue.

## Size

The dance box is the greeting introduction size, `calc(128px * 1.4)` (179.2px), `image-rendering: pixelated`. Blue Rigby is 1.4× that.

## Routine

`danceRoutine(flavor)` in `rigby-dances.ts` has three parts:

- **Intro, once:** eat (`nom nom nom...`), swell blue (`COOKIE!!!`), wayfarers, leap to his first spot.
- **Loop, until scroll (about 11.6s):** toprock, leap, drop, six-step, backspin, leap, headspin, freeze, leap, windmill, airchair, leap, toprock, cool pose, and a leap back to the first spot so it repeats seamlessly.
- **Outro:** deflate to orange where he is, then sit.

He leaps between five viewport spots in an arc through his jump frames. The spots keep blue Rigby on screen. The flavor stretches one signature move (backspin, headspin, windmill or freeze).

Poses step with `steps(1, end)`. Only the leaps move smoothly. Nothing rotates the bitmap with interpolation.

## Playback

`CookieHuntService.collect` stores `pendingDance` until `RigbyGuide` claims it. Duplicates, restores and restart do not arm a dance.

He starts where the guide placed him in clear space (`companionSpace`), then dances over the page with `pointer-events: none`. If there is no clear space to start, the picture is skipped and the `role="status"` collection announcement still fires.

A scroll sets `danceEnding`, and the player runs the outro before `finished` ends the dance. Route change, Escape (unless typing in a field), a failed sprite load, or the manual trick/feed controls end it at once. Resize does not. Pause suspends every layer. Reduced motion shows blue Rigby in wayfarers, still, for 1600ms, then ordinary Rigby. Forced colors hide the bitmap and show a Canvas/CanvasText fallback.

A keyboard-only Pause/Resume control uses the `slide-motion-control` focus pattern. The dance host is `aria-hidden`. The collection status carries the reward. Analytics are unchanged, with no per-frame events.

The blue sheet is loaded only by the deferred dance component after a collection. No preload and no `fetchpriority`.
