import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../icon/icon';
import { pauseIcon } from '../icon/icons/pause';
import { playIcon } from '../icon/icons/play';
import { PublicTrack } from '../../services/public-track';

import { arrowRightIcon } from '../icon/icons/arrow-right';

@Component({
  selector: 'app-tcc-slide',
  imports: [Icon, RouterLink, PublicTrack],
  templateUrl: './tcc-slide.html',
  styleUrl: './tcc-slide.scss',
})
export class TccSlide {
  protected readonly icons = { arrowRight: arrowRightIcon, pause: pauseIcon, play: playIcon };
  readonly active = input(true);
  readonly motionPaused = signal(false);
  readonly pageVisible = signal(false);
  readonly enhanced = signal(false);
  readonly sizes = '(min-width: 1344px) 1280px, calc(100vw - clamp(1rem, 4vw, 2rem) * 2 - 2px)';
  readonly focalSizes =
    '(max-width: 600px) calc(93vw - 2rem), (min-width: 1344px) 977px, calc(77vw - 2rem)';
  private readonly rendered = signal(false);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    afterNextRender(() => {
      const update = () => this.pageVisible.set(!this.document.hidden);
      update();
      this.rendered.set(true);
      this.document.addEventListener('visibilitychange', update);
      this.destroyRef.onDestroy(() =>
        this.document.removeEventListener('visibilitychange', update),
      );
    });
    effect(() => {
      // Artwork enhancement is first-use only, after hydration; no metric provider is mounted.
      if (this.rendered() && this.active()) this.enhanced.set(true);
    });
  }
}
