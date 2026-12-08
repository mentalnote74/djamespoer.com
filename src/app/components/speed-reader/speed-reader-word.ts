import { Component, input } from '@angular/core';
import type { SpeedReaderSession } from './speed-reader-session';

/**
 * Shows one word with its focal letter fixed at the center line. Three text
 * nodes that only ever change their text: the same DOM for every word.
 *
 * Hidden from assistive technology: a word every fraction of a second is not
 * speech. Screen-reader users get playback status, the paused sentence and
 * the article itself, which stays the accessible way to read.
 */
@Component({
  selector: 'app-speed-reader-word',
  templateUrl: './speed-reader-word.html',
  styleUrl: './speed-reader-word.scss',
})
export class SpeedReaderWord {
  readonly session = input.required<SpeedReaderSession>();
}
