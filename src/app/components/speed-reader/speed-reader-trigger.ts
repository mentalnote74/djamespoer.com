import { Component, input, output } from '@angular/core';
import { Icon } from '../icon/icon';
import { bookOpenIcon } from '../icon/icons/book-open';

let nextId = 0;

/** The opt-in button and its reading-time estimate. Loads with the page, so it stays small. */
@Component({
  selector: 'app-speed-reader-trigger',
  imports: [Icon],
  templateUrl: './speed-reader-trigger.html',
  styleUrl: './speed-reader-trigger.scss',
})
export class SpeedReaderTrigger {
  /** Estimated minutes at the current speed; 0 when unknown. */
  readonly minutes = input.required<number>();
  readonly wpm = input.required<number>();
  /** The visitor clicked and the reader is still loading. */
  readonly loading = input(false);
  readonly activate = output<void>();

  protected readonly icon = bookOpenIcon;
  protected readonly estimateId = `speed-reader-estimate-${++nextId}`;
}
