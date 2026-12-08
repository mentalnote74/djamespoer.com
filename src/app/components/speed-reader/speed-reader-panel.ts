import { Component, ElementRef, effect, input, output, viewChild } from '@angular/core';
import { Icon } from '../icon/icon';
import { refreshCwIcon } from '../icon/icons/refresh-cw';
import { xIcon } from '../icon/icons/x';
import { SpeedReaderControls } from './speed-reader-controls';
import { SpeedReaderHighlight } from './speed-reader-highlight';
import { SpeedReaderProgress } from './speed-reader-progress';
import type { SpeedReaderSession } from './speed-reader-session';
import { SpeedReaderSpeed } from './speed-reader-speed';
import { SpeedReaderWord } from './speed-reader-word';

let nextId = 0;

/**
 * The reader's modal shell. A native <dialog> supplies focus containment,
 * Escape, the inert page behind it and focus return to the trigger.
 */
@Component({
  selector: 'app-speed-reader-panel',
  imports: [
    Icon,
    SpeedReaderSpeed,
    SpeedReaderWord,
    SpeedReaderControls,
    SpeedReaderProgress,
    SpeedReaderHighlight,
  ],
  templateUrl: './speed-reader-panel.html',
  styleUrl: './speed-reader-panel.scss',
})
export class SpeedReaderPanel {
  readonly session = input.required<SpeedReaderSession>();
  readonly open = input.required<boolean>();
  readonly label = input('');
  readonly shown = output<void>();
  readonly closed = output<'close' | 'return'>();

  protected readonly closeIcon = xIcon;
  protected readonly restartIcon = refreshCwIcon;
  protected readonly titleId = `speed-reader-title-${++nextId}`;

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private returning = false;

  constructor() {
    effect(() => {
      const dialog = this.dialog().nativeElement;
      if (this.open() && !dialog.open) {
        dialog.showModal();
        this.shown.emit();
      }
    });
  }

  protected close(): void {
    this.dialog().nativeElement.close();
  }

  protected returnToArticle(): void {
    this.returning = true;
    this.close();
  }

  /** Every way out (button, Escape, return) ends here. */
  protected onClose(): void {
    this.closed.emit(this.returning ? 'return' : 'close');
    this.returning = false;
  }
}
