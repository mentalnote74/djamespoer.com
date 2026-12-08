import { afterNextRender, Component, computed, DestroyRef, inject, makeStateKey, signal, TransferState } from '@angular/core';
import { RigbyPreferences } from '../../features/cookie-preferences/rigby-preferences';
import { RigbyGuide } from '../../features/cookie-hunt/rigby-guide';
import { HiddenCookie } from '../../features/cookie-hunt/hidden-cookie';
import { RouterOutlet } from '@angular/router';

const RIGBY_STARTUP_DELAY_MS = 20_000;
const INITIAL_LAYOUT = makeStateKey<boolean>('page-independent-layout');

@Component({
  imports: [RouterOutlet, RigbyGuide, HiddenCookie],
  selector: 'app-page',
  styleUrl: './page.scss',
  templateUrl: './page.html',
})
export class Page {
  private readonly transferState = inject(TransferState);
  readonly independentLayout = signal(this.transferState.get(INITIAL_LAYOUT, false));
  private readonly rigby = inject(RigbyPreferences);
  private readonly destroy = inject(DestroyRef);
  private readonly startupDelayElapsed = signal(false);
  readonly rigbyRequested = computed(
    () =>
      this.rigby.greetingRequest() > 0 ||
      (this.rigby.enabled() &&
        (this.startupDelayElapsed() || this.rigby.controlsRequested())),
  );

  constructor() {
    afterNextRender(() => {
      const timer = window.setTimeout(
        () => this.startupDelayElapsed.set(true),
        RIGBY_STARTUP_DELAY_MS,
      );
      this.destroy.onDestroy(() => window.clearTimeout(timer));
    });
  }

  setLayout(layout: unknown): void {
    const independent = layout === 'independent';
    this.independentLayout.set(independent);
    this.transferState.set(INITIAL_LAYOUT, independent);
  }
}
