import { afterRenderEffect, Directive, ElementRef, inject, input } from '@angular/core';
import { PublicAnalytics } from '../../services/public-analytics';

@Directive({ selector: '[homeBlockExposure]' })
export class HomeBlockExposure {
  readonly block = input<string | null>(null, { alias: 'homeBlockExposure' });
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly analytics = inject(PublicAnalytics);

  constructor() {
    afterRenderEffect((onCleanup) => {
      const block = this.block();
      if (!block || typeof IntersectionObserver === 'undefined') return;
      const observer = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        observer.disconnect();
        this.analytics.track('homepage_block_exposure', {
          location: 'page-content',
          block_id: block,
        });
      });
      observer.observe(this.host.nativeElement);
      onCleanup(() => observer.disconnect());
    });
  }
}
