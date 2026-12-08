import { DOCUMENT } from '@angular/common';
import {
  Component,
  DestroyRef,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { PublicAnalytics } from '../../services/public-analytics';
import { DEFAULT_WPM, clampWpm } from './engine/speed';
import { SpeedReaderPanel } from './speed-reader-panel';
import type { SpeedReaderSession } from './speed-reader-session';
import type { SpeedReaderSource } from './speed-reader-source';
import { SpeedReaderTrigger } from './speed-reader-trigger';

/** The visitor's chosen speed, kept on this device only. */
const SPEED_KEY = 'speedReader.wpm.v1';

/**
 * Speedreader's one public component:
 * `<app-speed-reader [source]="content" [words]="wordCount" label="Article title" />`
 *
 * A page supplies its existing content and nothing else. The facade owns the
 * session's lifecycle and the speed preference. Only this and the trigger load
 * with the page; the engine and the reader UI load when a visitor opens it.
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
  protected readonly session = signal<SpeedReaderSession | null>(null);

  protected readonly minutes = computed(() => {
    const source = this.source();
    const words = this.words() ?? (typeof source === 'string' ? countWords(source) : 0);
    return words > 0 ? Math.max(1, Math.round(words / this.wpm())) : 0;
  });

  constructor() {
    afterNextRender(() => this.wpm.set(this.storedWpm()));
    inject(DestroyRef).onDestroy(() => this.session()?.destroy());
  }

  protected async open(): Promise<void> {
    // Starts loading the reader UI; the engine loads alongside it.
    this.opened.set(true);
    let session = this.session();
    try {
      if (!session) {
        const { openSession } = await import('./speed-reader-session');
        session = await openSession(this.source(), {
          wpm: this.wpm(),
          document: this.document,
          analytics: this.analytics,
          onSpeed: (wpm) => this.storeWpm(wpm),
        });
        this.session.set(session);
      }
      session.opened();
    } catch {
      // Offline or a failed chunk: the article is still there to read.
      this.opened.set(false);
    }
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
