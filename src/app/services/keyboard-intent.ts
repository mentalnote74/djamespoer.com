import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID, signal } from '@angular/core';

/**
 * Turns true the first time a key is pressed anywhere on the page.
 *
 * Content below the fold renders when it scrolls into view. Tab can't scroll
 * an empty placeholder into view, so keyboard and screen reader users would
 * never reach that content (SCRUM-289). Rendering it on idle fixed that but put
 * a long rendering task into every page load. Rendering it on the first key
 * press reaches keyboard users without charging anyone else on load.
 */
@Injectable({ providedIn: 'root' })
export class KeyboardIntent {
  private readonly pressed = signal(false);
  readonly active = this.pressed.asReadonly();

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    const document = inject(DOCUMENT);
    if (document.documentElement.dataset['keyboardIntent'] === 'true') {
      this.pressed.set(true);
      return;
    }
    document.addEventListener('keydown', () => this.pressed.set(true), {
      capture: true,
      once: true,
    });
  }
}
