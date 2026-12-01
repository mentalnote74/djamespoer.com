import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { TyrannyOfGoodEnoughSlide } from './tyranny-of-good-enough-slide';

describe('Tyranny of Good Enough slide', () => {
  let fixture: ComponentFixture<TyrannyOfGoodEnoughSlide>;
  let intersect: (entries: IntersectionObserverEntry[]) => void;
  const originalDecode = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'decode');

  function media(reduced: boolean) {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: reduced && query.includes('prefers-reduced-motion'),
      addEventListener() {},
      removeEventListener() {},
    }));
  }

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
    media(false);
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
      imports: [TyrannyOfGoodEnoughSlide],
      providers: [provideRouter([])],
    });
  });

  afterEach(() => {
    fixture?.destroy();
    document.getElementById('tyranny-of-good-enough-motion')?.remove();
    vi.unstubAllGlobals();
    if (originalDecode) Object.defineProperty(HTMLImageElement.prototype, 'decode', originalDecode);
    else Reflect.deleteProperty(HTMLImageElement.prototype, 'decode');
  });

  function motionImages(): HTMLImageElement[] {
    return [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLImageElement>(
        '.ge-motion img',
      ),
    ];
  }

  it('lazy-loads the poster and withholds motion until the slide is in view', async () => {
    fixture = TestBed.createComponent(TyrannyOfGoodEnoughSlide);
    fixture.detectChanges();
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const poster = root.querySelector<HTMLImageElement>('.ge-poster img');
    expect(poster?.getAttribute('loading')).toBe('lazy');
    expect(poster?.getAttribute('fetchpriority')).toBeNull();
    expect(poster?.getAttribute('width')).toBe('2172');
    expect(poster?.getAttribute('height')).toBe('724');
    expect(poster?.getAttribute('sizes')).toContain('(min-width: 1344px) 1280px');
    expect(poster?.alt).toContain('Employee of the Month');
    expect(root.querySelector('a')?.getAttribute('href')).toBe(
      '/blognostisphere/the-tyranny-of-good-enough',
    );
    expect(root.querySelector('a')?.getAttribute('trackSlide')).toBe('the-tyranny-of-good-enough');
    expect(root.querySelector('h2')?.textContent).toBe('The Tyranny of Good Enough');
    expect(root.querySelector('button')?.classList.contains('slide-motion-control')).toBe(true);
    expect(document.querySelector('link[rel="preload"]')).toBeNull();
    for (const image of motionImages()) expect(image.hasAttribute('src')).toBe(false);
    expect(document.getElementById('tyranny-of-good-enough-motion')).toBeNull();

    intersect([{ isIntersecting: true } as IntersectionObserverEntry]);
    await fixture.whenStable();
    const motion = document.getElementById('tyranny-of-good-enough-motion');
    expect(motion?.getAttribute('href')).toBe(
      '/assets/registered-slides/the-tyranny-of-good-enough/motion.css',
    );
    motion?.dispatchEvent(new Event('load'));
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.componentInstance.live()).toBe(true);
    });
    for (const image of motionImages()) {
      expect(image.getAttribute('src')).toContain(
        '/assets/registered-slides/the-tyranny-of-good-enough/',
      );
    }
    expect(root.classList.contains('is-live')).toBe(true);
  });

  it('keeps reduced motion on the poster and omits the carousel link in hero mode', async () => {
    media(true);
    fixture = TestBed.createComponent(TyrannyOfGoodEnoughSlide);
    fixture.componentRef.setInput('hero', true);
    fixture.detectChanges();
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    intersect([{ isIntersecting: true } as IntersectionObserverEntry]);
    await fixture.whenStable();
    expect(root.querySelector('a')).toBeNull();
    expect(root.querySelector('h1, h2')).toBeNull();
    expect(root.querySelector('.ge-poster img')?.getAttribute('loading')).toBe('lazy');
    for (const image of motionImages()) expect(image.hasAttribute('src')).toBe(false);
    expect(document.getElementById('tyranny-of-good-enough-motion')).toBeNull();
    expect(document.querySelector('link[rel="preload"]')).toBeNull();
  });
});
