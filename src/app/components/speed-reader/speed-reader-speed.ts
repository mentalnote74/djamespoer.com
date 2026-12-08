import { Component, input } from '@angular/core';
import { MAX_WPM, MIN_WPM, WPM_STEP } from './engine/speed';
import type { SpeedReaderSession } from './speed-reader-session';

let nextId = 0;

/**
 * The reader's headline control: speed, first in the panel, with the current
 * pace shown large. A native slider that changes the pace live while it moves.
 */
@Component({
  selector: 'app-speed-reader-speed',
  templateUrl: './speed-reader-speed.html',
  styleUrl: './speed-reader-speed.scss',
})
export class SpeedReaderSpeed {
  readonly session = input.required<SpeedReaderSession>();

  protected readonly speedId = `speed-reader-speed-${++nextId}`;
  protected readonly limits = { min: MIN_WPM, max: MAX_WPM, step: WPM_STEP };

  protected changeSpeed(event: Event): void {
    this.session().setWpm(Number((event.target as HTMLInputElement).value));
  }
}
