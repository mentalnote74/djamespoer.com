import { Component, computed, input, output } from '@angular/core';
import { Icon } from '../icon/icon';
import { pauseIcon } from '../icon/icons/pause';
import { playIcon } from '../icon/icons/play';
import { MAX_WPM, MIN_WPM, WPM_STEP } from './engine/speed';
import type { SpeedReaderSession } from './speed-reader-session';

let nextId = 0;

/**
 * Play/pause, restart, sentence rewind, section navigation, speed and return
 * to the article. Native buttons and a native slider: every control has a
 * visible name a screen reader speaks as written.
 */
@Component({
  selector: 'app-speed-reader-controls',
  imports: [Icon],
  templateUrl: './speed-reader-controls.html',
  styleUrl: './speed-reader-controls.scss',
})
export class SpeedReaderControls {
  readonly session = input.required<SpeedReaderSession>();
  readonly returnToArticle = output<void>();

  protected readonly speedId = `speed-reader-speed-${++nextId}`;
  protected readonly limits = { min: MIN_WPM, max: MAX_WPM, step: WPM_STEP };
  protected readonly icons = { play: playIcon, pause: pauseIcon };

  protected readonly playing = computed(() => this.session().status() === 'playing');
  protected readonly playLabel = computed(() => {
    const status = this.session().status();
    if (status === 'playing') return 'Pause';
    return status === 'finished' ? 'Play again' : 'Play';
  });
  protected readonly hasSections = computed(() => this.session().plan.sections.length > 1);

  protected changeSpeed(event: Event): void {
    this.session().setWpm(Number((event.target as HTMLInputElement).value));
  }
}
