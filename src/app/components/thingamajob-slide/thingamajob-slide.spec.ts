import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { ThingamajobSlide } from './thingamajob-slide';

describe('Thingamajob v2 poster-first slide', () => {
  let fixture: ComponentFixture<ThingamajobSlide>;
  let intersect: (entries: IntersectionObserverEntry[]) => void;
  const originalDecode = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'decode');

  beforeEach(() => {
    intersect = () => undefined;
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: (entries: IntersectionObserverEntry[]) => void) {
          intersect = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false, addEventListener() {}, removeEventListener() {} })),
    );
    vi.stubGlobal('requestIdleCallback', (callback: IdleRequestCallback) => {
      queueMicrotask(() => callback({ didTimeout: false, timeRemaining: () => 50 }));
      return 1;
    });
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      queueMicrotask(() => callback(0));
      return 1;
    });
    Object.defineProperty(HTMLImageElement.prototype, 'decode', {
      configurable: true,
      value: vi.fn(() => Promise.resolve()),
    });
    TestBed.configureTestingModule({
      imports: [ThingamajobSlide],
      providers: [provideRouter([])],
    });
  });

  afterEach(() => {
    fixture?.destroy();
    document.head.querySelectorAll('link[data-thingamajob-poster], #thingamajob-v2-motion').forEach((node) => node.remove());
    vi.unstubAllGlobals();
    if (originalDecode) Object.defineProperty(HTMLImageElement.prototype, 'decode', originalDecode);
    else Reflect.deleteProperty(HTMLImageElement.prototype, 'decode');
  });

  function motionImages(): HTMLImageElement[] {
    return [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLImageElement>('.tj-anim img'),
    ];
  }

  it('keeps the hero poster eager and leaves every motion plate unloaded', async () => {
    fixture = TestBed.createComponent(ThingamajobSlide);
    fixture.componentRef.setInput('pageHeading', true);
    fixture.componentRef.setInput('showExplore', false);
    fixture.detectChanges();
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const poster = root.querySelector<HTMLImageElement>('.tj-poster img');
    expect(poster?.getAttribute('src')).toContain('/desktop/poster-1440.webp');
    expect(poster?.getAttribute('srcset')).toContain('poster-2172.webp 2172w');
    expect(poster?.getAttribute('loading')).toBe('eager');
    expect(poster?.getAttribute('fetchpriority')).toBe('high');
    expect(poster?.getAttribute('decoding')).toBeNull();
    expect(poster?.getAttribute('width')).toBe('2172');
    expect(poster?.getAttribute('height')).toBe('724');
    expect(poster?.alt).toContain('brass machine');
    expect(root.querySelector('.tj-poster source')?.getAttribute('srcset')).toContain(
      '/mobile/poster-384.avif 384w',
    );
    expect(root.querySelector('h1')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Thingamajob Evidence-backed hiring briefs',
    );
    expect(root.querySelector('p')?.textContent).toBe('Truth before tailoring.');
    expect(root.querySelector('a')).toBeNull();
    expect(root.querySelector('button')?.textContent?.trim()).toBe('Pause motion');
    expect(root.querySelector('button')?.getAttribute('aria-pressed')).toBe('false');
    for (const image of motionImages()) {
      expect(image.hasAttribute('src')).toBe(false);
      expect(image.getAttribute('data-src')).toContain('/thingamajob-v2/');
    }
    const preloads = [...document.head.querySelectorAll('link[data-thingamajob-poster]')];
    expect(preloads).toHaveLength(2);
    expect(preloads.map((link) => link.getAttribute('media'))).toEqual([
      '(min-width: 701px)',
      '(max-width: 700px)',
    ]);
    for (const link of preloads) {
      expect(link.getAttribute('rel')).toBe('preload');
      expect(link.getAttribute('as')).toBe('image');
      expect(link.getAttribute('type')).toBe('image/avif');
      expect(link.getAttribute('fetchpriority')).toBe('high');
      expect(link.getAttribute('imagesrcset')).toContain('.avif');
      expect(link.getAttribute('imagesizes')).toBe(
        '(min-width: 1344px) 1280px, calc(100vw - clamp(1rem, 4vw, 2rem) * 2 - 2px)',
      );
    }
    expect(document.getElementById('thingamajob-v2-motion')).toBeNull();
  });

  it('restores the carousel slide with a lazy poster and the case-study link', async () => {
    fixture = TestBed.createComponent(ThingamajobSlide);
    fixture.detectChanges();
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const poster = root.querySelector<HTMLImageElement>('.tj-poster img');
    expect(poster?.getAttribute('loading')).toBe('lazy');
    expect(poster?.getAttribute('fetchpriority')).toBeNull();
    expect(root.querySelector('h1')).toBeNull();
    expect(root.querySelector('h2')?.textContent).toBe('Thingamajob');
    expect(root.querySelector('a')?.getAttribute('href')).toBe('/thingamajob#case-study-heading');
    expect(root.querySelector('a')?.getAttribute('aria-label')).toBe('Explore Thingamajob case study');
    expect(root.querySelector('.slide-explore')?.textContent).toBe('Explore');
    expect(document.head.querySelector('link[data-thingamajob-poster]')).toBeNull();
    fixture.componentInstance.toggleMotion();
    fixture.detectChanges();
    expect(root.querySelector('button')?.getAttribute('aria-pressed')).toBe('true');
    expect(root.querySelector('button')?.textContent?.trim()).toBe('Play motion');
  });

  it('loads no motion bytes when reduced motion is requested', async () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        matches: query.includes('reduce'),
        addEventListener() {},
        removeEventListener() {},
      })),
    );
    fixture = TestBed.createComponent(ThingamajobSlide);
    fixture.componentRef.setInput('pageHeading', true);
    fixture.detectChanges();
    await fixture.whenStable();
    intersect([{ isIntersecting: true } as IntersectionObserverEntry]);
    await fixture.whenStable();
    for (const image of motionImages()) expect(image.hasAttribute('src')).toBe(false);
    expect(document.getElementById('thingamajob-v2-motion')).toBeNull();
  });

  it('assigns plate sources only after the slide is in view and idle', async () => {
    fixture = TestBed.createComponent(ThingamajobSlide);
    fixture.componentRef.setInput('pageHeading', true);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(motionImages().every((image) => !image.hasAttribute('src'))).toBe(true);
    intersect([{ isIntersecting: true } as IntersectionObserverEntry]);
    await fixture.whenStable();
    const link = document.getElementById('thingamajob-v2-motion');
    expect(link).toBeInstanceOf(HTMLLinkElement);
    link?.dispatchEvent(new Event('load'));
    await fixture.whenStable();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.componentInstance.live()).toBe(true);
    });
    for (const image of motionImages()) {
      expect(image.getAttribute('src')).toContain('/thingamajob-v2/');
      expect(image.getAttribute('srcset')).toContain('.webp');
    }
    const source = fixture.nativeElement.querySelector('.tj-anim source');
    expect(source?.getAttribute('srcset')).toContain('.avif');
  });
});
