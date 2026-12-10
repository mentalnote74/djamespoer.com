import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicTrack } from '../../services/public-track';
import { Icon } from '../icon/icon';
import { pauseIcon } from '../icon/icons/pause';
import { playIcon } from '../icon/icons/play';

// Existing case-study anchor. The artwork and carousel registration stay on this component.
export const THINGAMAJOB_SLIDE_DESTINATION = {
  route: '/thingamajob',
  fragment: 'case-study-heading',
} as const;

const ROOT = '/assets/registered-slides/thingamajob-v2/';
const DESKTOP_WIDTHS = [768, 1440, 2172] as const;
const MOBILE_WIDTHS = [384, 768, 1200] as const;

// Same slot the hero actually paints, so the responsive preload matches the poster request.
export const THINGAMAJOB_POSTER_SIZES =
  '(min-width: 1344px) 1280px, calc(100vw - clamp(1rem, 4vw, 2rem) * 2 - 2px)';

function srcset(
  family: 'desktop' | 'mobile',
  name: string,
  widths: readonly number[],
  format: 'avif' | 'webp',
): string {
  return widths
    .map((width) => `${ROOT}${family}/${name}-${width}.${format} ${width}w`)
    .join(', ');
}

@Component({
  selector: 'app-thingamajob-slide',
  imports: [Icon, RouterLink, PublicTrack],
  templateUrl: './thingamajob-slide.html',
  styleUrl: './thingamajob-slide.scss',
  host: {
    class: 'slide-surface',
    '[class.is-live]': 'live()',
    '[class.is-paused]': 'paused()',
    '[attr.aria-labelledby]': 'titleId',
  },
})
export class ThingamajobSlide implements OnInit, OnDestroy {
  /** Icons for this view's buttons (SCRUM-366). */
  protected readonly icons = {
    play: playIcon,
    pause: pauseIcon,
  };
  readonly active = input(true);
  readonly pageHeading = input(false);
  readonly showExplore = input(true);
  readonly titleId = 'thingamajob-slide-title';
  readonly stageId = 'thingamajob-slide';
  readonly destination = THINGAMAJOB_SLIDE_DESTINATION;
  readonly sizes = THINGAMAJOB_POSTER_SIZES;
  readonly posterFallback = `${ROOT}desktop/poster-1440.webp`;
  readonly posterDesktopAvif = srcset('desktop', 'poster', DESKTOP_WIDTHS, 'avif');
  readonly posterDesktopWebp = srcset('desktop', 'poster', DESKTOP_WIDTHS, 'webp');
  readonly posterMobileAvif = srcset('mobile', 'poster', MOBILE_WIDTHS, 'avif');
  readonly posterMobileWebp = srcset('mobile', 'poster', MOBILE_WIDTHS, 'webp');
  readonly userPaused = signal(false);
  readonly live = signal(false);
  // Stay paused and poster-only until the browser confirms motion is allowed and the slide is showing.
  private readonly inView = signal(false);
  private readonly foreground = signal(false);
  private readonly posterOnly = signal(true);
  readonly paused = computed(
    () =>
      this.userPaused() ||
      !this.inView() ||
      !this.foreground() ||
      !this.active() ||
      this.posterOnly(),
  );
  private readonly document = inject(DOCUMENT);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private armed = false;

  constructor() {
    afterNextRender(() => this.observe());
    // active() can change without a new observation. Queue the check so it never
    // writes or fetches during the effect that noticed the change.
    effect(() => {
      this.active();
      this.queueArm();
    });
  }

  private queueArm(): void {
    const view = this.document.defaultView;
    const run = () => {
      if (this.active() && this.inView() && this.foreground() && !this.posterOnly()) this.arm();
    };
    if (view && typeof view.queueMicrotask === 'function') view.queueMicrotask(run);
    else queueMicrotask(run);
  }

  ngOnInit(): void {
    if (this.pageHeading()) this.installPosterPreload();
  }

  ngOnDestroy(): void {
    // Leave the server-rendered preload in the serialized document.
    if (!this.browser) return;
    this.document.head
      ?.querySelectorAll('link[data-thingamajob-poster]')
      .forEach((node) => node.remove());
  }

  toggleMotion(): void {
    this.userPaused.update((paused) => !paused);
  }

  private installPosterPreload(): void {
    const head = this.document.head;
    // Domino's prerender document implements appendChild and not ParentNode.append.
    // A failed preload must not abort the hero render.
    if (!head || typeof head.appendChild !== 'function' || typeof head.querySelector !== 'function')
      return;
    if (head.querySelector('link[data-thingamajob-poster]')) return;
    try {
      for (const [family, src] of [
        ['desktop', this.posterDesktopAvif],
        ['mobile', this.posterMobileAvif],
      ] as const) {
        const link = this.document.createElement('link');
        link.setAttribute('rel', 'preload');
        link.setAttribute('as', 'image');
        link.setAttribute('type', 'image/avif');
        link.setAttribute('fetchpriority', 'high');
        link.setAttribute('imagesrcset', src);
        link.setAttribute('imagesizes', this.sizes);
        link.setAttribute(
          'media',
          family === 'desktop' ? '(min-width: 701px)' : '(max-width: 700px)',
        );
        link.setAttribute('data-thingamajob-poster', family);
        head.appendChild(link);
      }
    } catch {
      // The poster markup remains the LCP request if the host document cannot take links.
    }
  }

  private observe(): void {
    const view = this.document.defaultView;
    if (!view?.matchMedia || typeof view.IntersectionObserver !== 'function') return;
    const reduced = view.matchMedia('(prefers-reduced-motion: reduce)');
    const forced = view.matchMedia('(forced-colors: active)');
    const read = () => {
      this.posterOnly.set(reduced.matches || forced.matches);
      this.foreground.set(!this.document.hidden);
      this.queueArm();
    };
    read();
    const observer = new view.IntersectionObserver((entries) => {
      this.inView.set(entries.some((entry) => entry.isIntersecting));
      this.queueArm();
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

  private arm(): void {
    if (this.armed || !this.browser || this.posterOnly() || !this.active()) return;
    const view = this.document.defaultView;
    if (!view) return;
    this.armed = true;
    const start = () => {
      if (typeof view.requestIdleCallback === 'function') {
        view.requestIdleCallback(() => void this.loadPlates(), { timeout: 4000 });
      } else {
        view.setTimeout(() => void this.loadPlates(), 300);
      }
    };
    if (this.document.readyState === 'complete') start();
    else view.addEventListener('load', start, { once: true });
  }

  private loadMotionCss(): Promise<void> {
    const id = 'thingamajob-v2-motion';
    const existing = this.document.getElementById(id);
    if (existing instanceof HTMLLinkElement && existing.dataset['loaded'] === 'true') {
      return Promise.resolve();
    }
    const link = existing instanceof HTMLLinkElement ? existing : this.document.createElement('link');
    if (!existing) {
      link.id = id;
      link.rel = 'stylesheet';
      link.href = `${ROOT}motion.css`;
      this.document.head?.append(link);
    }
    return new Promise((resolve) => {
      const finish = () => {
        link.dataset['loaded'] = 'true';
        resolve();
      };
      if (link.dataset['loaded'] === 'true') {
        resolve();
        return;
      }
      link.addEventListener('load', finish, { once: true });
      link.addEventListener('error', finish, { once: true });
    });
  }

  private async loadPlates(): Promise<void> {
    if (this.destroyRef.destroyed || this.posterOnly()) return;
    await this.loadMotionCss();
    if (this.destroyRef.destroyed || this.posterOnly()) return;
    const root = this.element.nativeElement;
    root.querySelectorAll<HTMLSourceElement>('.tj-anim source[data-srcset]').forEach((source) => {
      if (source.dataset['srcset']) source.srcset = source.dataset['srcset'];
    });
    const images = [...root.querySelectorAll<HTMLImageElement>('.tj-anim img[data-src]')];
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
    if (!view || this.destroyRef.destroyed || this.posterOnly()) return;
    const reveal = () => {
      if (!this.destroyRef.destroyed) this.live.set(true);
    };
    if (typeof view.requestAnimationFrame === 'function') view.requestAnimationFrame(reveal);
    else reveal();
  }
}
