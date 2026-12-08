import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Icon } from '../icon/icon';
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

/** How long the controls stay visible after the pointer moves during playback. */
const REVEAL_MS = 2500;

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
  protected readonly titleId = `speed-reader-title-${++nextId}`;

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private returning = false;

  /**
   * Focus mode: while playing, everything but the word fades so nothing
   * competes for the eye. Pointer movement brings the controls back briefly,
   * as on a video player; a keyboard-focused control always stays visible.
   */
  private readonly revealed = signal(false);
  private revealTimer = 0;
  protected readonly focusMode = computed(
    () => this.session().status() === 'playing' && !this.revealed(),
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.revealTimer));
    effect(() => {
      const dialog = this.dialog().nativeElement;
      if (this.open() && !dialog.open) {
        dialog.showModal();
        this.shown.emit();
      }
    });
  }

  protected reveal(): void {
    this.revealed.set(true);
    clearTimeout(this.revealTimer);
    this.revealTimer = window.setTimeout(() => this.revealed.set(false), REVEAL_MS);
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
