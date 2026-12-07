import { afterNextRender, DestroyRef, Directive, ElementRef, inject, signal } from '@angular/core';

/**
 * Marks its host with `data-near-viewport` once the host comes within a screen of the viewport.
 *
 * SCRUM-284: a CSS background or mask image cannot take `loading="lazy"`, so anything below the
 * fold that paints from one is fetched with the first paint. Styles gate the image on this
 * attribute instead, which keeps the download out of the critical window. Pair each gated rule
 * with `@media (scripting: none)` so the image still shows when JavaScript is off.
 */
@Directive({
  selector: '[nearViewport]',
  host: { '[attr.data-near-viewport]': "near() ? '' : null" },
})
export class NearViewport {
  readonly near = signal(false);

  constructor() {
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroy = inject(DestroyRef);
    // Browser only: prerendered HTML ships without the attribute.
    afterNextRender(() => {
      if (typeof IntersectionObserver === 'undefined') {
        this.near.set(true);
        return;
      }
      const observer = new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          this.near.set(true);
          observer.disconnect();
        },
        // One screen of lead time, so the image is ready before it scrolls into view.
        { rootMargin: '100% 0px' },
      );
      observer.observe(element);
      destroy.onDestroy(() => observer.disconnect());
    });
  }
}
