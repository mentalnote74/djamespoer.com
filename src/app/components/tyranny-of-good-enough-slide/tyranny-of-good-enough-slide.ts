import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  afterNextRender,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  PLATFORM_ID,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicTrack } from '../../services/public-track';
import { Icon } from '../icon/icon';
import { pauseIcon } from '../icon/icons/pause';
import { playIcon } from '../icon/icons/play';
const ROOT = '/assets/registered-slides/the-tyranny-of-good-enough/';

// The shell caps the painted slide at 1280px; every width paints the full 3:1 frame.
export const TYRANNY_POSTER_SIZES =
  '(min-width: 1344px) 1280px, calc((100vw - clamp(1rem, 4vw, 2rem) * 2 - 2px) * 1)';

@Component({
  selector: 'app-tyranny-of-good-enough-slide',
  imports: [Icon, RouterLink, PublicTrack],
  templateUrl: './tyranny-of-good-enough-slide.html',
  styleUrl: './tyranny-of-good-enough-slide.scss',
  host: {
    class: 'ge slide-surface',
    '[class.is-live]': 'live()',
    '[class.is-paused]': 'userPaused() || !active()',
    '[class.is-offscreen]': 'offscreen()',
  },
})
export class TyrannyOfGoodEnoughSlide {
  protected readonly icons = { pause: pauseIcon, play: playIcon };
  readonly active = input(true);
  readonly hero = input(false);
  readonly titleId = 'tyranny-of-good-enough-title';
  readonly stageId = 'tyranny-of-good-enough-stage';
  readonly sizes = TYRANNY_POSTER_SIZES;
  readonly posterFallback = `${ROOT}desktop/poster-1440.webp`;
  readonly posterAvif = [768, 1440, 2172]
    .map((width) => `${ROOT}desktop/poster-${width}.avif ${width}w`)
    .join(', ');
  readonly posterWebp = [768, 1440, 2172]
    .map((width) => `${ROOT}desktop/poster-${width}.webp ${width}w`)
    .join(', ');
  readonly userPaused = signal(false);
  readonly live = signal(false);
  // Stay poster-only until the slide is actually in view.
  readonly offscreen = signal(true);
  private readonly document = inject(DOCUMENT);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private armed = false;
  private idleReady = false;
  private foreground = false;
  private reducedMotion = true;

  constructor() {
    afterNextRender(() => this.observe());
    // The carousel toggles active() without a new intersection.
    effect(() => {
      this.active();
      this.tryLoad();
    });
  }

  toggleMotion(): void {
    this.userPaused.update((paused) => !paused);
  }

  private observe(): void {
    const view = this.document.defaultView;
    if (!view?.matchMedia || typeof view.IntersectionObserver !== 'function') return;
    const reduced = view.matchMedia('(prefers-reduced-motion: reduce)');
    const forced = view.matchMedia('(forced-colors: active)');
    const read = () => {
      this.reducedMotion = reduced.matches || forced.matches;
      this.foreground = !this.document.hidden;
      this.tryLoad();
    };
    read();
    const start = () => {
      const idle = () => {
        this.idleReady = true;
        this.tryLoad();
      };
      if (typeof view.requestIdleCallback === 'function') {
        view.requestIdleCallback(idle, { timeout: 2000 });
      } else {
        view.setTimeout(idle, 200);
      }
    };
    if (this.document.readyState === 'complete') start();
    else view.addEventListener('load', start, { once: true });
    const observer = new view.IntersectionObserver((entries) => {
      this.offscreen.set(!entries.some((entry) => entry.isIntersecting));
      this.tryLoad();
    });
    observer.observe(this.element.nativeElement);
    reduced.addEventListener('change', read);
    forced.addEventListener('change', read);
    this.document.addEventListener('visibilitychange', read);
    this.destroyRef.onDestroy(() => {
      observer.disconnect();
      reduced.removeEventListener('change', read);
      forced.removeEventListener('change', read);
      this.document.removeEventListener('visibilitychange', read);
    });
  }

  private tryLoad(): void {
    if (
      !this.idleReady ||
      this.armed ||
      !this.browser ||
      this.destroyRef.destroyed ||
      this.reducedMotion ||
      this.offscreen() ||
      !this.foreground ||
      !this.active()
    )
      return;
    this.armed = true;
    void this.loadPlates();
  }

  private loadMotionCss(): Promise<void> {
    const id = 'tyranny-of-good-enough-motion';
    const existing = this.document.getElementById(id);
    if (existing instanceof HTMLLinkElement && existing.dataset['loaded'] === 'true') {
      return Promise.resolve();
    }
    const link =
      existing instanceof HTMLLinkElement ? existing : this.document.createElement('link');
    if (!existing) {
      link.id = id;
      link.rel = 'stylesheet';
      link.href = `${ROOT}motion.css`;
      this.document.head?.appendChild(link);
    }
    return new Promise((resolve) => {
      const finish = () => {
        link.dataset['loaded'] = 'true';
        resolve();
      };
      link.addEventListener('load', finish, { once: true });
      link.addEventListener('error', finish, { once: true });
    });
  }

  private async loadPlates(): Promise<void> {
    if (this.destroyRef.destroyed || this.reducedMotion) return;
    await this.loadMotionCss();
    if (this.destroyRef.destroyed || this.reducedMotion) return;
    const root = this.element.nativeElement;
    root.querySelectorAll<HTMLSourceElement>('.ge-motion source[data-srcset]').forEach((source) => {
      if (source.dataset['srcset']) source.srcset = source.dataset['srcset'];
    });
    const images = [...root.querySelectorAll<HTMLImageElement>('.ge-motion img[data-src]')];
    for (const image of images) {
      if (image.dataset['srcset']) image.srcset = image.dataset['srcset'];
      if (image.dataset['src']) image.src = image.dataset['src'];
    }
    await Promise.all(
      images.map((image) =>
        typeof image.decode === 'function' ? image.decode().catch(() => undefined) : undefined,
      ),
    );
    const view = this.document.defaultView;
    if (!view || this.destroyRef.destroyed || this.reducedMotion) return;
    const reveal = () => {
      if (!this.destroyRef.destroyed && !this.reducedMotion) this.live.set(true);
    };
    if (typeof view.requestAnimationFrame === 'function') view.requestAnimationFrame(reveal);
    else reveal();
  }
}
