import { DOCUMENT } from '@angular/common';
import {
  Component,
  DestroyRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { PublicAnalytics } from '../../services/public-analytics';
import { DEFAULT_WPM, clampWpm } from './engine/speed';
import { SpeedReaderPanel } from './speed-reader-panel';
import type { SpeedReaderSession } from './speed-reader-session';
import type { SpeedReaderSource } from './speed-reader-source';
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
 * session's lifecycle and the speed preference. The trigger loads with the
 * page. The reader and its engine load only when a visitor opens Speedreader.
 */
@Component({
  selector: 'app-speed-reader',
  imports: [SpeedReaderTrigger, SpeedReaderPanel],
  templateUrl: './speed-reader.html',
})
export class SpeedReader {
  readonly source = input.required<SpeedReaderSource>();
  /** Word count for the estimate shown before opening. Counted from a string source if omitted. */
  readonly words = input<number>();
  /** What is being read, such as the article title. */
  readonly label = input('');

  private readonly document = inject(DOCUMENT);
  private readonly analytics = inject(PublicAnalytics);

  protected readonly wpm = signal(DEFAULT_WPM);
  protected readonly opened = signal(false);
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

  protected async open(): Promise<void> {
    if (this.opened()) return; // already opening: a second click changes nothing
    // The reader UI and the engine both start loading on this click.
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

function countWords(text: string): number {
  return text.match(/\S+/g)?.length ?? 0;
}
