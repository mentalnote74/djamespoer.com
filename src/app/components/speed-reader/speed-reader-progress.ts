import { Component, computed, input, signal } from '@angular/core';
import type { SpeedReaderSession } from './speed-reader-session';

let nextId = 0;

/**
 * Section, position and time left, with a native slider for scrubbing.
 *
 * While the slider has focus during playback it holds still: a value that
 * moved every few seconds under a screen reader's focus would talk over the
 * reading. It catches up as soon as focus leaves or playback stops.
 */
@Component({
  selector: 'app-speed-reader-progress',
  templateUrl: './speed-reader-progress.html',
  styleUrl: './speed-reader-progress.scss',
})
export class SpeedReaderProgress {
  readonly session = input.required<SpeedReaderSession>();

  protected readonly sliderId = `speed-reader-position-${++nextId}`;
  private readonly focused = signal(false);
  private readonly held = signal(0);

  private readonly livePercent = computed(() => Math.round(this.session().progress() * 100));

  protected readonly percent = computed(() =>
    this.focused() && this.session().status() === 'playing' ? this.held() : this.livePercent(),
  );
  protected readonly remaining = computed(() => spokenDuration(this.session().remainingMs()));
  protected readonly valueText = computed(
    () => `${this.percent()}% read, ${this.remaining()} left`,
  );

  protected focus(): void {
    this.held.set(this.livePercent());
    this.focused.set(true);
  }

  protected blur(): void {
    this.focused.set(false);
  }

  protected scrub(event: Event): void {
    const percent = Number((event.target as HTMLInputElement).value);
    this.held.set(percent);
    this.session().seekProgress(percent / 100);
  }
}

/** "3 minutes 20 seconds": read the same way on screen and by a screen reader. */
function spokenDuration(ms: number): string {
  const seconds = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  const parts: string[] = [];
  if (minutes) parts.push(`${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`);
  if (rest || !minutes) parts.push(`${rest} ${rest === 1 ? 'second' : 'seconds'}`);
  return parts.join(' ');
}
