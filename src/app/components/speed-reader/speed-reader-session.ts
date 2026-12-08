import { computed, signal, type WritableSignal } from '@angular/core';
import type { PublicAnalytics } from '../../services/public-analytics';
import { contentFromText, type ReadableContent } from './engine/readable-content';
import {
  buildReadingPlan,
  sectionIndexAt,
  sentenceText,
  type ReadingPlan,
} from './engine/reading-plan';
import { SpeedReaderPlayback, type PlaybackState } from './engine/playback';
import type { SpeedReaderAction, SpeedReaderSource } from './speed-reader-source';

/**
 * One reading session: the plan, the playback engine, the signals the reader
 * UI renders from, and the session's analytics and focus handling. Loaded only
 * when a visitor opens the reader, so none of it reaches the page's first load.
 */

export interface SessionOptions {
  readonly wpm: number;
  readonly document: Document;
  readonly analytics: Pick<PublicAnalytics, 'track'>;
  /** Called when the visitor settles on a new speed. */
  readonly onSpeed: (wpm: number) => void;
}

/** Resolves the source, then starts a session. Element support loads only when needed. */
export async function openSession(
  source: SpeedReaderSource,
  options: SessionOptions,
): Promise<SpeedReaderSession> {
  return new SpeedReaderSession(await resolveSource(source), options);
}

export class SpeedReaderSession {
  readonly plan: ReadingPlan;
  /** False for plain text, which has no place in the page to return to. */
  readonly hasAnchors: boolean;

  private readonly elements: ReadonlyMap<string, Element> | null;
  private readonly playback: SpeedReaderPlayback;
  private readonly snapshot: WritableSignal<PlaybackState>;
  private readonly unsubscribe: () => void;
  private readonly reported = new Set<SpeedReaderAction>();

  readonly status = computed(() => this.snapshot().status);
  readonly wpm = computed(() => this.snapshot().wpm);
  readonly token = computed(() => this.plan.tokens[this.snapshot().index] ?? null);
  // Both read the engine; reading the snapshot first re-runs them whenever playback moves.
  readonly progress = computed(() => {
    this.snapshot();
    return this.playback.progress;
  });
  readonly remainingMs = computed(() => {
    this.snapshot();
    return this.playback.remainingMs;
  });
  readonly sectionHeading = computed(() => {
    const section = this.plan.sections[sectionIndexAt(this.plan, this.snapshot().index)];
    return section?.heading ?? '';
  });
  /** The sentence around the current word, shown whenever playback stops. */
  readonly context = computed(() =>
    this.status() === 'playing' ? '' : sentenceText(this.plan, this.snapshot().index),
  );
  /** Polite status text: changes only when playback starts, stops or ends. */
  readonly announcement = signal('Ready. Press Play to start.');

  constructor(
    resolved: ResolvedSource,
    private readonly options: SessionOptions,
  ) {
    this.plan = buildReadingPlan(resolved.content);
    this.elements = resolved.elements;
    this.hasAnchors = resolved.hasAnchors;
    this.playback = new SpeedReaderPlayback(this.plan, { wpm: options.wpm });
    this.snapshot = signal(this.playback.state);
    this.unsubscribe = this.playback.subscribe((state) => this.changed(state));
    options.document.addEventListener('visibilitychange', this.pauseWhenHidden);
  }

  toggle(): void {
    this.playback.toggle();
  }

  pause(): void {
    this.playback.pause();
  }

  restart(): void {
    this.playback.restart();
  }

  rewindSentence(): void {
    this.playback.rewindSentence();
    this.report('rewind');
  }

  forwardSentence(): void {
    this.playback.forwardSentence();
  }

  previousSection(): void {
    this.playback.previousSection();
  }

  nextSection(): void {
    this.playback.nextSection();
  }

  seekProgress(fraction: number): void {
    this.playback.seekProgress(fraction);
  }

  /** Live speed change while the slider moves. */
  setWpm(wpm: number): void {
    this.playback.setWpm(wpm);
  }

  /** The visitor settled on a speed. */
  commitWpm(): void {
    this.options.onSpeed(this.wpm());
    this.report('speed', { wpm: this.wpm() });
  }

  opened(): void {
    this.report('open');
  }

  /** The reader closed. On return, focus moves to the paragraph being read. */
  closed(reason: 'close' | 'return'): void {
    this.playback.pause();
    this.report('exit', { progress: this.playback.progress });
    if (reason !== 'return') return;

    const target = this.returnTarget();
    if (target instanceof HTMLElement) {
      focusForReading(target);
      this.report('return');
    }
  }

  /** The page element holding the current word, for return-to-article. */
  returnTarget(): Element | null {
    const token = this.token();
    if (!token || !this.hasAnchors) return null;
    const id = this.plan.blocks[token.blockIndex].id;
    return this.elements?.get(id) ?? this.options.document.getElementById(id);
  }

  destroy(): void {
    this.options.document.removeEventListener('visibilitychange', this.pauseWhenHidden);
    this.unsubscribe();
    this.playback.destroy();
  }

  private readonly pauseWhenHidden = (): void => {
    if (this.options.document.visibilityState === 'hidden') this.playback.pause();
  };

  private changed(state: PlaybackState): void {
    const previous = this.snapshot().status;
    this.snapshot.set(state);
    if (state.status === previous) return;

    if (state.status === 'playing') {
      this.report('start', { wpm: state.wpm });
      this.announcement.set(`Playing at ${state.wpm} words per minute.`);
    } else if (state.status === 'paused') {
      this.report('pause');
      this.announcement.set(`Paused. ${Math.round(this.playback.progress * 100)} percent read.`);
    } else if (state.status === 'finished') {
      this.report('complete', { wpm: state.wpm });
      this.announcement.set('Finished. Restart, or return to the article.');
    }
  }

  private report(action: SpeedReaderAction, detail?: { wpm?: number; progress?: number }): void {
    // Start, pause and rewind are counted once per session: enough to show the
    // controls are used, never a stream of events.
    const once = action === 'start' || action === 'pause' || action === 'rewind';
    if (once && this.reported.has(action)) return;
    this.reported.add(action);

    this.options.analytics.track('speed_reader', {
      location: 'page-content',
      action,
      ...(detail?.wpm ? { reading_speed: String(detail.wpm) } : {}),
      ...(detail?.progress !== undefined
        ? { reading_progress: progressBand(detail.progress) }
        : {}),
    });
  }
}

export interface ResolvedSource {
  readonly content: ReadableContent;
  readonly elements: ReadonlyMap<string, Element> | null;
  readonly hasAnchors: boolean;
}

async function resolveSource(source: SpeedReaderSource): Promise<ResolvedSource> {
  if (typeof source === 'function') return resolveSource(await source());
  if (typeof source === 'string') {
    return { content: contentFromText(source), elements: null, hasAnchors: false };
  }
  if ('nodeType' in source) {
    const { contentFromElement } = await import('./engine/element-source');
    const { content, elements } = contentFromElement(source);
    return { content, elements, hasAnchors: true };
  }
  return { content: source, elements: null, hasAnchors: true };
}

/** Coarse bands only: analytics never learns a reader's exact position. */
function progressBand(progress: number): '0-25' | '25-50' | '50-75' | '75-100' {
  if (progress < 0.25) return '0-25';
  if (progress < 0.5) return '25-50';
  if (progress < 0.75) return '50-75';
  return '75-100';
}

/**
 * Moves keyboard and screen-reader focus to the paragraph being read, so
 * reading continues from there. A temporary tabindex makes plain text
 * focusable and is removed as soon as focus moves on.
 */
function focusForReading(target: HTMLElement): void {
  if (!target.hasAttribute('tabindex')) {
    target.setAttribute('tabindex', '-1');
    target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
  }
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: 'center' });
}
