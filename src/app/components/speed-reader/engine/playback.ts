import {
  nextSentenceStartAfter,
  planDurationMs,
  sectionIndexAt,
  sentenceStartAt,
  type ReadingPlan,
} from './reading-plan';
import { DEFAULT_WPM, clampWpm } from './speed';

/**
 * Plays a reading plan one token at a time.
 *
 * One timer at a time, never a loop. Each token is due at an absolute time
 * on a monotonic clock, so small timer jitter never adds up to drift. When
 * the page was throttled and a token comes due very late, the timeline
 * restarts from now: playback never skips a word and never bursts to catch up.
 *
 * Framework-free: the Angular facade owns this object and listens for changes.
 */

/** Lateness beyond this restarts the timeline instead of shortening words. */
const LATE_TOLERANCE_MS = 50;
/** Rewinding this close to a sentence's start goes back one more sentence. */
const REWIND_GRACE_TOKENS = 2;

export interface PlaybackClock {
  now(): number;
  schedule(callback: () => void, delayMs: number): unknown;
  cancel(handle: unknown): void;
}

export const browserClock: PlaybackClock = {
  now: () => performance.now(),
  schedule: (callback, delayMs) => setTimeout(callback, delayMs),
  cancel: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

export type PlaybackStatus = 'ready' | 'playing' | 'paused' | 'finished';

export interface PlaybackState {
  readonly index: number;
  readonly status: PlaybackStatus;
  readonly wpm: number;
}

export interface PlaybackOptions {
  readonly wpm?: number;
  readonly clock?: PlaybackClock;
  readonly timeline?: readonly number[];
}

export class SpeedReaderPlayback {
  private index = 0;
  private status: PlaybackStatus = 'ready';
  private wpm: number;
  private timer: unknown = null;
  private destroyed = false;
  /** When the current token's display time ends, on the clock's timeline. */
  private dueAt = 0;
  private pausedRemaining: number | undefined;
  private readonly timeline?: readonly number[];
  private readonly clock: PlaybackClock;
  private readonly listeners = new Set<(state: PlaybackState) => void>();

  constructor(
    readonly plan: ReadingPlan,
    options: PlaybackOptions = {},
  ) {
    this.wpm = clampWpm(options.wpm ?? DEFAULT_WPM);
    this.clock = options.clock ?? browserClock;
    this.timeline = options.timeline;
  }

  get state(): PlaybackState {
    return { index: this.index, status: this.status, wpm: this.wpm };
  }

  /** Position on the presentation timeline, including partial tokens. */
  get elapsedMs(): number {
    if (!this.timeline) return 0;
    if (this.status === 'finished') return this.timeline[this.plan.tokens.length];
    const start = this.timeline[this.index];
    const end = this.timeline[this.index + 1];
    const remaining = this.status === 'playing'
      ? Math.max(0, this.dueAt - this.clock.now())
      : this.pausedRemaining ?? end - start;
    return Math.max(start, end - remaining);
  }

  /** Share of the reading time already behind the current token, 0 to 1. */
  get progress(): number {
    const total = this.plan.starts[this.plan.tokens.length];
    if (this.status === 'finished') return 1;
    return total > 0 ? this.plan.starts[this.index] / total : 0;
  }

  /** Reading time left from the start of the current token. */
  get remainingMs(): number {
    if (this.status === 'finished') return 0;
    return planDurationMs(this.plan, this.wpm) * (1 - this.progress);
  }

  subscribe(listener: (state: PlaybackState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  play(): void {
    if (this.destroyed || this.status === 'playing' || this.plan.tokens.length === 0) return;
    if (this.status === 'finished') this.index = 0;
    this.status = 'playing';
    this.showCurrentToken();
    this.notify();
  }

  pause(): void {
    if (this.status !== 'playing') return;
    if (this.timeline) this.pausedRemaining = Math.max(0, this.dueAt - this.clock.now());
    this.stopTimer();
    this.status = 'paused';
    this.notify();
  }

  toggle(): void {
    if (this.status === 'playing') this.pause();
    else this.play();
  }

  restart(): void {
    this.seek(0);
  }

  /** Moves to a token. Playback keeps playing; a finished reader becomes paused. */
  seek(index: number): void {
    this.pausedRemaining = undefined;
    const last = this.plan.tokens.length - 1;
    this.index = Math.min(Math.max(0, Math.round(index)), Math.max(0, last));
    if (this.status === 'finished') this.status = 'paused';
    if (this.status === 'playing') this.showCurrentToken();
    this.notify();
  }

  /** Moves to the token at a share of the reading time, for scrubbing. */
  seekProgress(fraction: number): void {
    const starts = this.plan.starts;
    const target = Math.min(1, Math.max(0, fraction)) * starts[this.plan.tokens.length];
    let low = 0;
    let high = Math.max(0, this.plan.tokens.length - 1);
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (starts[middle] <= target) low = middle;
      else high = middle - 1;
    }
    this.seek(low);
  }

  /** Back to the start of this sentence, or the one before if it just began. */
  rewindSentence(): void {
    const start = sentenceStartAt(this.plan, this.index);
    const justBegan = this.index - start < REWIND_GRACE_TOKENS && start > 0;
    this.seek(justBegan ? sentenceStartAt(this.plan, start - 1) : start);
  }

  /** On to the start of the next sentence. The last sentence has nowhere to go. */
  forwardSentence(): void {
    const next = nextSentenceStartAfter(this.plan, this.index);
    if (next >= 0) this.seek(next);
  }

  goToSection(sectionIndex: number): void {
    const section = this.plan.sections[sectionIndex];
    if (section) this.seek(section.firstToken);
  }

  /** Back to this section's start, or the one before if already there. */
  previousSection(): void {
    const current = sectionIndexAt(this.plan, this.index);
    const atStart = this.plan.sections[current]?.firstToken === this.index;
    this.goToSection(atStart ? current - 1 : current);
  }

  nextSection(): void {
    this.goToSection(sectionIndexAt(this.plan, this.index) + 1);
  }

  /** Changes speed, keeping the share of the current token already shown. */
  setWpm(wpm: number): void {
    if (this.timeline) return;
    const next = clampWpm(wpm);
    if (next === this.wpm) return;
    if (this.status === 'playing') {
      const now = this.clock.now();
      this.dueAt = now + Math.max(0, this.dueAt - now) * (this.wpm / next);
      this.wpm = next;
      this.scheduleTick();
    } else {
      this.wpm = next;
    }
    this.notify();
  }

  /** Stops the timer and drops listeners for good. Safe to call more than once. */
  destroy(): void {
    this.destroyed = true;
    this.stopTimer();
    this.listeners.clear();
    if (this.status === 'playing') this.status = 'paused';
  }

  /** Shows the current token for its full time, starting now. */
  private showCurrentToken(): void {
    this.dueAt = this.clock.now() + (this.pausedRemaining ?? this.tokenMs(this.index));
    this.pausedRemaining = undefined;
    this.scheduleTick();
  }

  private tick(): void {
    this.timer = null;
    if (this.status !== 'playing') return;

    if (this.index >= this.plan.tokens.length - 1) {
      this.status = 'finished';
      this.notify();
      return;
    }

    this.index += 1;
    const now = this.clock.now();
    const late = now - this.dueAt > LATE_TOLERANCE_MS;
    this.dueAt = (late ? now : this.dueAt) + this.tokenMs(this.index);
    this.scheduleTick();
    this.notify();
  }

  private scheduleTick(): void {
    this.stopTimer();
    const delay = Math.max(0, this.dueAt - this.clock.now());
    this.timer = this.clock.schedule(() => this.tick(), delay);
  }

  private stopTimer(): void {
    if (this.timer === null) return;
    this.clock.cancel(this.timer);
    this.timer = null;
  }

  private tokenMs(index: number): number {
    if (this.timeline) return this.timeline[index + 1] - this.timeline[index];
    return (this.plan.tokens[index].weight * 60_000) / this.wpm;
  }

  private notify(): void {
    const state = this.state;
    for (const listener of this.listeners) listener(state);
  }
}
