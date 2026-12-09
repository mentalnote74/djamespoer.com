import {
  Component,
  ElementRef,
  effect,
  input,
  output,
  viewChild,
} from '@angular/core';
import { Icon } from '../icon/icon';
import { pauseIcon } from '../icon/icons/pause';
import { refreshCwIcon } from '../icon/icons/refresh-cw';
import { undo2Icon } from '../icon/icons/undo-2';
import { xIcon } from '../icon/icons/x';
import { SpeedReaderControls } from './speed-reader-controls';
import { SpeedReaderProgress } from './speed-reader-progress';
import type { SpeedReaderSession } from './speed-reader-session';
import { SpeedReaderSpeed } from './speed-reader-speed';
import { SpeedReaderTuning } from './speed-reader-tuning';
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
    SpeedReaderTuning,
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
  protected readonly returnIcon = undo2Icon;
  protected readonly pauseIcon = pauseIcon;
  protected readonly titleId = `speed-reader-title-${++nextId}`;

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly stage = viewChild.required<ElementRef<HTMLDialogElement>>('stage');
  private returning = false;

  constructor() {
    effect(() => {
      const dialog = this.dialog().nativeElement;
      if (this.open() && !dialog.open) {
        dialog.showModal();
        this.shown.emit();
      }
    });

    // The presentation is open exactly while playing. Closing it here when
    // playback finishes runs before the status text updates, so the reader
    // is no longer inert when "Finished" is announced.
    effect(() => {
      const stage = this.stage().nativeElement;
      const playing = this.session().status() === 'playing';
      if (playing && !stage.open) stage.showModal();
      if (!playing && stage.open) stage.close();
    });
  }

  protected closeStage(): void {
    this.stage().nativeElement.close();
  }

  /** A click on the dialog itself, not its card, is a click on the backdrop. */
  protected closeStageFromBackdrop(event: MouseEvent): void {
    if (event.target === this.stage().nativeElement) this.closeStage();
  }

  /** Every way out of the presentation (Pause, Escape, backdrop) pauses. */
  protected onStageClose(): void {
    this.session().pause();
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
