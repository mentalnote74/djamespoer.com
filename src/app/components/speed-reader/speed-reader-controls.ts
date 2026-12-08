import { Component, computed, input } from '@angular/core';
import { Icon } from '../icon/icon';
import { chevronLeftIcon } from '../icon/icons/chevron-left';
import { chevronRightIcon } from '../icon/icons/chevron-right';
import { pauseIcon } from '../icon/icons/pause';
import { playIcon } from '../icon/icons/play';
import { skipBackIcon } from '../icon/icons/skip-back';
import { skipForwardIcon } from '../icon/icons/skip-forward';
import type { SpeedReaderSession } from './speed-reader-session';

/**
 * The transport row: Play between sentence and section moves. Native buttons
 * whose visible text is the name a screen reader speaks.
 */
@Component({
  selector: 'app-speed-reader-controls',
  imports: [Icon],
  templateUrl: './speed-reader-controls.html',
  styleUrl: './speed-reader-controls.scss',
})
export class SpeedReaderControls {
  readonly session = input.required<SpeedReaderSession>();

  protected readonly icons = {
    play: playIcon,
    pause: pauseIcon,
    back: chevronLeftIcon,
    forward: chevronRightIcon,
    previousSection: skipBackIcon,
    nextSection: skipForwardIcon,
  };

  protected readonly playing = computed(() => this.session().status() === 'playing');
  protected readonly playLabel = computed(() => {
    const status = this.session().status();
    if (status === 'playing') return 'Pause';
    return status === 'finished' ? 'Play again' : 'Play';
  });
  protected readonly hasSections = computed(() => this.session().plan.sections.length > 1);
}
