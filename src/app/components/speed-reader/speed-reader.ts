import { DOCUMENT } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { PublicAnalytics } from '../../services/public-analytics';
import { DEFAULT_WPM, clampWpm } from './engine/speed';
import { SpeedReaderPanel } from './speed-reader-panel';
import type { SpeedReaderSession } from './speed-reader-session';
import type { SpeedReaderSource } from './speed-reader-source';
import { SpeedReaderDemo } from './speed-reader-demo';
import demo from '../../content/speedreader-demo.json';
import { SpeedReaderTrigger } from './speed-reader-trigger';

/** The visitor's chosen speed, kept on this device only. */
const SPEED_KEY = 'speedReader.wpm.v1';
/** Opening faster than this shows no spinner, so a quick open never flickers. */
const LOADING_DELAY_MS = 200;

/**
 * Speedreader's one public component:
 * `<app-speed-reader [source]="content" [words]="wordCount" label="Article title" />`
 *
 * A page supplies its existing content and nothing else. The facade owns the
 * session's lifecycle and the speed preference. Only this and the trigger load
 * with the page; the engine and the reader UI follow once the page has settled.
 */
@Component({
  selector: 'app-speed-reader',
  imports: [SpeedReaderTrigger, SpeedReaderPanel, SpeedReaderDemo],
  templateUrl: './speed-reader.html',
  styleUrl: './speed-reader-facade.scss',
})
export class SpeedReader {
  readonly source = input.required<SpeedReaderSource>();
  /** Word count for the estimate shown before opening. Counted from a string source if omitted. */
  readonly words = input<number>();
  /** What is being read, such as the article title. */
  readonly label = input('');
  readonly demonstration = input<'carousel' | 'hero'>();
  readonly demoActive = input(true);
  readonly demoAutoplay = input(false);
  protected readonly demo = demo;
  protected readonly demoRequested = signal(false);
  protected readonly motionAllowed = signal(false);
  protected readonly demoInView = signal(false);
  protected readonly demoPlayer = viewChild<SpeedReaderDemo>('demoPlayer');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly document = inject(DOCUMENT);
  private readonly analytics = inject(PublicAnalytics);

  protected readonly wpm = signal(DEFAULT_WPM);
  protected readonly opened = signal(false);
  /** True once the page has loaded and the browser is idle: time to fetch the reader. */
  protected readonly warm = signal(false);
  /** Shown on the trigger only when opening takes long enough to notice. */
  protected readonly loading = signal(false);
  private loadingTimer: ReturnType<typeof setTimeout> | undefined;
  protected readonly session = signal<SpeedReaderSession | null>(null);

  protected readonly minutes = computed(() => {
    const source = this.source();
    const words = this.words() ?? (typeof source === 'string' ? countWords(source) : 0);
    return words > 0 ? Math.max(1, Math.round(words / this.wpm())) : 0;
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      this.wpm.set(this.storedWpm());
      if (this.demonstration()) {
        const query = this.document.defaultView?.matchMedia('(prefers-reduced-motion: reduce)');
        if (query) {
          const update = () => this.motionAllowed.set(!query.matches);
          update();
          query.addEventListener('change', update);
          destroyRef.onDestroy(() => query.removeEventListener('change', update));
        }
        if (typeof IntersectionObserver === 'undefined') {
          this.demoInView.set(true);
        } else {
          const observer = new IntersectionObserver(([entry]) => {
            this.demoInView.set(entry.isIntersecting);
          });
          observer.observe(this.host.nativeElement);
          destroyRef.onDestroy(() => observer.disconnect());
        }
        return;
      }
      const cancel = whenPageSettles(this.document, () => this.prefetch());
      destroyRef.onDestroy(cancel);
    });
    destroyRef.onDestroy(() => {
      clearTimeout(this.loadingTimer);
      this.session()?.destroy();
    });

    // A page can reuse this component for new content, as an article route
    // does between articles: the old session must not read the old text.
    effect(() => {
      this.source();
      untracked(() => this.reset());
    });
  }

  protected toggleDemo(): void {
    const player = this.demoPlayer();
    if (player) player.toggle();
    else this.demoRequested.set(true);
  }

  protected async open(): Promise<void> {
    if (this.opened()) return; // already opening: a second click changes nothing
    // Starts loading the reader UI, if the background fetch hasn't already.
    this.opened.set(true);
    this.loadingTimer = setTimeout(() => this.loading.set(true), LOADING_DELAY_MS);
    let session = this.session();
    try {
      if (!session) {
        const source = this.source();
        const { openSession } = await import('./speed-reader-session');
        session = await openSession(source, {
          wpm: this.wpm(),
          document: this.document,
          analytics: this.analytics,
          onSpeed: (wpm) => this.storeWpm(wpm),
        });
        // The content changed while it loaded: this session reads the old text.
        if (source !== this.source()) {
          session.destroy();
          return;
        }
        this.session.set(session);
      }
      session.opened();
    } catch {
      // Offline or a failed chunk: the article is still there to read.
      this.opened.set(false);
      this.shown();
    }
  }

  private reset(): void {
    this.session()?.destroy();
    this.session.set(null);
    this.opened.set(false);
    this.shown();
  }

  /** The reader is on screen, or failed to load: either way, stop showing progress. */
  protected shown(): void {
    clearTimeout(this.loadingTimer);
    this.loading.set(false);
  }

  protected closed(reason: 'close' | 'return'): void {
    this.opened.set(false);
    this.session()?.closed(reason);
  }

  /**
   * First paint ships only the trigger's HTML. The reader UI and engine are
   * fetched in the background once nothing else needs the network or the
   * main thread, so a click opens the reader without waiting.
   */
  private prefetch(): void {
    this.warm.set(true);
    // A failed prefetch is retried by open(), so errors are ignored here.
    import('./speed-reader-session').catch(() => undefined);
    if (this.source() instanceof Element) {
      import('./engine/element-source').catch(() => undefined);
    }
  }

  private storedWpm(): number {
    try {
      const stored = this.document.defaultView?.localStorage.getItem(SPEED_KEY);
      return stored ? clampWpm(Number(stored)) : DEFAULT_WPM;
    } catch {
      return DEFAULT_WPM;
    }
  }

  private storeWpm(wpm: number): void {
    this.wpm.set(wpm);
    try {
      this.document.defaultView?.localStorage.setItem(SPEED_KEY, String(wpm));
    } catch {
      /* The choice still applies for this visit. */
    }
  }
}

/**
 * Runs a task after the window's load event and then an idle period, so it
 * never competes with the page's own loading. Returns a cancel function.
 */
function whenPageSettles(document: Document, task: () => void): () => void {
  const window = document.defaultView;
  if (!window) return () => undefined;

  let idleHandle: number | undefined;
  const runWhenIdle = () => {
    idleHandle =
      typeof window.requestIdleCallback === 'function'
        ? window.requestIdleCallback(task, { timeout: 5_000 })
        : window.setTimeout(task, 1_000);
  };

  if (document.readyState === 'complete') runWhenIdle();
  else window.addEventListener('load', runWhenIdle, { once: true });

  return () => {
    window.removeEventListener('load', runWhenIdle);
    if (idleHandle === undefined) return;
    if (typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idleHandle);
    else window.clearTimeout(idleHandle);
  };
}

function countWords(text: string): number {
  return text.match(/\S+/g)?.length ?? 0;
}
