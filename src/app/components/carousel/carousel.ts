import { MobileDelivery } from '../../services/mobile-delivery';
import { Icon } from '../icon/icon';
import { chevronLeftIcon } from '../icon/icons/chevron-left';
import { chevronRightIcon } from '../icon/icons/chevron-right';
import { pauseIcon } from '../icon/icons/pause';
import { playIcon } from '../icon/icons/play';
import {
  afterNextRender,
  AfterContentInit,
  Component,
  computed,
  contentChildren,
  DestroyRef,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { CarouselSlide } from './carousel-slide';

export const CAROUSEL_INTERVAL_MS = 9_000;

@Component({
  imports: [Icon, NgTemplateOutlet],
  selector: 'app-carousel',
  styleUrl: './carousel.scss',
  templateUrl: './carousel.html',
})
export class Carousel implements AfterContentInit {
  protected readonly icons = {
    chevronLeft: chevronLeftIcon,
    chevronRight: chevronRightIcon,
    pause: pauseIcon,
    play: playIcon,
  };
  private readonly destroyRef = inject(DestroyRef);
  private readonly browserReady = signal(false);

  readonly delivery = inject(MobileDelivery);
  readonly mobileProfile = input(false);
  private readonly explicitPlay = signal(false);

  readonly showPreviousNext = input(true);
  readonly showPausePlay = input(true);
  readonly autoRotate = input(true);
  /** Milliseconds; reject values that cannot safely schedule a browser timer. */
  readonly rotationInterval = input(CAROUSEL_INTERVAL_MS, {
    transform: (value: number) => {
      if (!Number.isInteger(value) || value <= 0 || value > 2_147_483_647) {
        throw new RangeError('Carousel rotationInterval must be a positive timer-safe integer.');
      }
      return value;
    },
  });
  readonly showSlideNavigation = input(true);
  readonly slides = contentChildren(CarouselSlide);
  readonly slideOrder = input<readonly string[]>([]);
  readonly orderedSlides = computed(() => {
    const slides = this.slides();
    const order = this.slideOrder();
    if (!order.length) return slides;
    const byId = new Map(slides.map((slide) => [slide.id(), slide]));
    const requested = order
      .map((id) => byId.get(id))
      .filter((slide): slide is CarouselSlide => !!slide);
    return [...new Set([...requested, ...slides])];
  });
  readonly currentIndex = linkedSignal<number, number>({
    source: () => this.slides().length,
    computation: (count, previous) => Math.max(0, Math.min(previous?.value ?? 0, count - 1)),
  });
  readonly prefersReducedMotion = signal(false);
  readonly currentSlide = computed(() => this.orderedSlides()[this.currentIndex()]);
  private readonly rotationRequested = linkedSignal(() => this.autoRotate());
  readonly isPlaying = computed(
    () => this.rotationRequested() && !this.prefersReducedMotion() && this.slides().length > 1,
  );
  readonly currentPosition = computed(() => (this.slides().length ? this.currentIndex() + 1 : 0));
  private readonly nextSlide = computed(() => {
    const slides = this.orderedSlides();
    return slides[(this.currentIndex() + 1) % slides.length];
  });
  /** Set once the page has loaded and gone idle, so warming the next slide never delays startup. */
  private readonly warm = signal(false);

  /**
   * SCRUM-284: only the opening slide is prerendered. The rest prefetch on idle and render
   * once the page has loaded, so the next slide and any preloaded embed are ready before the
   * 9s rotation without joining the first paint. Rendering every hidden slide at startup was
   * most of the homepage's cost.
   */
  slideReady(slide: CarouselSlide): boolean {
    return (
      slide === this.currentSlide() ||
      (this.warm() && (slide === this.nextSlide() || slide.preload()))
    );
  }

  readonly transitionAt = signal<number | null>(null);

  private readonly rotationEffect = effect((onCleanup) => {
    const slideCount = this.slides().length;

    if (
      !this.browserReady() ||
      (this.mobileProfile() &&
        this.delivery.mobile() &&
        !this.delivery.settled() &&
        !this.explicitPlay()) ||
      !this.isPlaying() ||
      this.prefersReducedMotion() ||
      slideCount < 2
    ) {
      this.transitionAt.set(null);
      return;
    }

    const defaultDuration = this.rotationInterval();
    let timer: number;
    const scheduleNext = () => {
      const duration = this.currentSlide()?.dwellMs() ?? defaultDuration;
      this.transitionAt.set(Date.now() + duration);
      timer = window.setTimeout(() => {
        this.advance();
        scheduleNext();
      }, duration);
    };
    untracked(scheduleNext);
    onCleanup(() => window.clearTimeout(timer));
  });

  constructor() {
    afterNextRender(() => {
      // A pause key or click that arrived before hydration still wins over autoplay.
      if (document.documentElement.dataset['carouselPaused'] === 'true') {
        this.rotationRequested.set(false);
      }
      const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.prefersReducedMotion.set(motionPreference.matches);
      this.browserReady.set(true);
      motionPreference.addEventListener('change', this.handleMotionPreferenceChange);
      let cancelWarm = () => {};
      const reveal = () => {
        const scheduler = (window as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
        if (typeof scheduler?.yield === 'function') {
          void scheduler.yield().then(() => this.warm.set(true));
          return;
        }
        this.warm.set(true);
      };
      const warm = () => {
        if (this.slides().length < 2) return;
        if (typeof window.requestIdleCallback === 'function') {
          const id = window.requestIdleCallback(reveal, { timeout: 4000 });
          cancelWarm = () => window.cancelIdleCallback(id);
        } else {
          const id = window.setTimeout(reveal, 1000);
          cancelWarm = () => window.clearTimeout(id);
        }
      };
      if (document.readyState === 'complete') warm();
      else window.addEventListener('load', warm, { once: true });
      this.destroyRef.onDestroy(() => {
        motionPreference.removeEventListener('change', this.handleMotionPreferenceChange);
        window.removeEventListener('load', warm);
        cancelWarm();
      });
    });
  }

  ngAfterContentInit(): void {
    if (this.slides().length === 0) {
      throw new Error('Carousel requires at least one slide.');
    }
  }

  showPreviousSlide(): void {
    this.pause();
    const count = this.slides().length;
    if (count) this.currentIndex.update((index) => (index - 1 + count) % count);
  }

  showNextSlide(): void {
    this.pause();
    this.advance();
  }

  showSlide(index: number): void {
    if (!Number.isInteger(index) || index < 0 || index >= this.slides().length) {
      return;
    }

    this.pause();
    this.currentIndex.set(index);
  }

  toggleRotation(): void {
    if (this.isPlaying()) {
      this.pause();
      return;
    }

    if (!this.prefersReducedMotion() && this.slides().length > 1) {
      this.explicitPlay.set(true);
      this.rotationRequested.set(true);
    }
  }

  private readonly handleMotionPreferenceChange = (event: MediaQueryListEvent): void => {
    this.prefersReducedMotion.set(event.matches);

    if (event.matches) {
      this.pause();
    }
  };

  pauseForInteraction(slide: CarouselSlide): void {
    if (slide.dwellMs()) this.pause();
  }

  private pause(): void {
    this.rotationRequested.set(false);
  }

  private advance(): void {
    const count = this.slides().length;
    if (count) this.currentIndex.update((index) => (index + 1) % count);
  }
}
