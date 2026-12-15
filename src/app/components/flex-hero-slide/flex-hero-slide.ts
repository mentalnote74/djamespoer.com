import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { RouterLink } from '@angular/router';
import { PublicTrack } from '../../services/public-track';
import { Icon } from '../icon/icon';
import { pauseIcon } from '../icon/icons/pause';
import { playIcon } from '../icon/icons/play';

@Component({
  selector: 'app-flex-hero-slide',
  imports: [Icon, RouterLink, PublicTrack],
  templateUrl: './flex-hero-slide.html',
  styleUrls: ['./flex-hero-slide.scss', './flex-hero-overlays.scss'],
})
export class FlexHeroSlide {
  protected readonly icons = { pause: pauseIcon, play: playIcon };
  readonly active = input(true);
  readonly hero = input(false);
  readonly priority = input(false);
  readonly paused = signal(false);
  readonly toggle = (paused: boolean) => !paused;

  private readonly document = inject(DOCUMENT);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroy = inject(DestroyRef);
  private readonly inView = signal(false);
  private readonly visible = signal(false);

  readonly running = computed(
    () => this.active() && this.inView() && this.visible() && !this.paused(),
  );

  constructor() {
    afterNextRender(() => {
      const host = this.element.nativeElement;
      if (host.hasAttribute('data-flex-paused')) {
        this.paused.set(true);
        host.removeAttribute('data-flex-paused');
      }
      host.dispatchEvent(new Event('flex-motion-ready'));
      const updateVisibility = () => this.visible.set(!this.document.hidden);
      const observer = new IntersectionObserver(([entry]) => {
        this.inView.set(entry.isIntersecting);
      });
      updateVisibility();
      observer.observe(this.element.nativeElement);
      this.document.addEventListener('visibilitychange', updateVisibility);
      this.destroy.onDestroy(() => {
        observer.disconnect();
        this.document.removeEventListener('visibilitychange', updateVisibility);
      });
    });
  }
}
