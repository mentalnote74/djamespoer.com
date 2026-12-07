import { ConservatoryMotion } from './conservatory-motion';
import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  Component,
  computed,
  effect,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../icon/icon';
import { pauseIcon } from '../icon/icons/pause';
import { playIcon } from '../icon/icons/play';
import { SlideImage } from '../slide-image/slide-image';
import { PublicTrack } from '../../services/public-track';

@Component({
  host: { '[class.hero-view]': 'hero()' },
  selector: 'app-portfolio-slide',
  imports: [Icon, SlideImage, RouterLink, PublicTrack],
  templateUrl: './portfolio-slide.html',
  styleUrls: [
    './portfolio-slide.art.scss',
    './portfolio-slide.copy.scss',
    './portfolio-slide.motion.scss',
    './portfolio-slide.chameleon.scss',
    '../slide-visual/hero-presentation.scss',
  ],
})
export class PortfolioSlide {
  protected readonly icons = { pause: pauseIcon, play: playIcon };
  readonly active = input(true);
  readonly transitionAt = input<number | null>(null);
  private readonly motionReady = signal(false);
  private motion?: ConservatoryMotion;
  readonly hero = input(false);
  readonly priority = input(false);
  readonly sceneId = input('portfolio-conservatory-v2');
  readonly motionPaused = signal(false);
  private readonly visible = signal(false);
  private readonly inView = signal(false);
  private readonly reduced = signal(true);
  readonly running = computed(
    () =>
      this.active() && this.visible() && this.inView() && !this.motionPaused() && !this.reduced(),
  );
  private readonly document = inject(DOCUMENT);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroy = inject(DestroyRef);

  constructor() {
    effect((onCleanup) => {
      if (!this.motionReady()) return;
      if (!this.active()) this.motion?.reset();
      if (!this.running()) return;
      this.motion?.start();
      onCleanup(() => this.motion?.stop());
    });
    afterNextRender(() => {
      const view = this.document.defaultView;
      if (!view) return;
      this.motion = new ConservatoryMotion(
        this.element.nativeElement,
        () => this.transitionAt(),
        () => this.hero(),
      );
      this.motionReady.set(true);
      const cancelSkin = this.loadSkinWhenSettled(view);
      const media = view.matchMedia('(prefers-reduced-motion: reduce)');
      const updateVisibility = () => this.visible.set(!this.document.hidden);
      const updateMotion = () => {
        this.reduced.set(media.matches);
        if (media.matches) this.motion?.reveal();
      };
      updateVisibility();
      updateMotion();
      this.document.addEventListener('visibilitychange', updateVisibility);
      media.addEventListener('change', updateMotion);
      const observer = new IntersectionObserver((entries) =>
        this.inView.set(entries.some((entry) => entry.isIntersecting)),
      );
      observer.observe(this.element.nativeElement);
      this.destroy.onDestroy(() => {
        this.document.removeEventListener('visibilitychange', updateVisibility);
        media.removeEventListener('change', updateMotion);
        observer.disconnect();
        cancelSkin();
        this.motion?.destroy();
      });
    });
  }

  /**
   * SCRUM-296: the chameleon's skin (shader, worker and pixel sampling) is chunk B. It loads
   * only after window load and an idle moment, so it stays off the first-paint path. The rest
   * of the scene starts at once; the static body image stands in until the skin paints.
   */
  private loadSkinWhenSettled(view: Window): () => void {
    let cancelled = false;
    let idle = 0;
    let timer = 0;
    const load = async () => {
      const { LivingChameleon } = await import('./living-chameleon');
      if (cancelled || !this.motion) return;
      this.motion.attachSkin(new LivingChameleon(this.motion.chameleon));
    };
    const whenIdle = () => {
      if (typeof view.requestIdleCallback === 'function') idle = view.requestIdleCallback(() => void load(), { timeout: 2000 });
      else timer = view.setTimeout(() => void load(), 200);
    };
    if (this.document.readyState === 'complete') whenIdle();
    else view.addEventListener('load', whenIdle, { once: true });
    return () => {
      cancelled = true;
      view.removeEventListener('load', whenIdle);
      if (idle) view.cancelIdleCallback(idle);
      if (timer) view.clearTimeout(timer);
    };
  }

  toggleMotion(): void {
    this.motionPaused.update((value) => !value);
  }
}
