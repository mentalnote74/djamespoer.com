import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { PublicAnalytics } from '../../../services/public-analytics';
import { RigbyPreferences } from '../../cookie-preferences/rigby-preferences';
import { TipApi } from '../tip-api';
import { TIP_SESSION_ID } from '../tip-contract';
import { TIP_COPY } from '../tip-copy';
import { Icon } from '../../../components/icon/icon';
import { arrowLeftIcon } from '../../../components/icon/icons/arrow-left';
import { coffeeIcon } from '../../../components/icon/icons/coffee';
import { refreshCwIcon } from '../../../components/icon/icons/refresh-cw';
/** What the page shows. `unknown` never claims a charge either way: the receipt email decides. */
type View = 'confirming' | 'slow' | 'paid' | 'failed' | 'cancelled';
const POLL_MS = 2000;
/** "Polls briefly": about 20 seconds, then the receipt email is the final word. */
const GIVE_UP_MS = 20000;

/**
 * SCRUM-246: what a visitor sees when Stripe returns them. The redirect is never proof of
 * payment: the thanks view asks the Worker, which asks Stripe. Rigby's thank-you shows only on a
 * verified payment. SCRUM-259: shown inside the Coffee drawer, not as a page of its own.
 */
@Component({
  selector: 'app-coffee-return',
  imports: [Icon],
  templateUrl: './coffee-return.html',
  styleUrl: './coffee-return.scss',
})
export class CoffeeReturn {
  protected readonly icons = {
    arrowLeft: arrowLeftIcon,
    coffee: coffeeIcon,
    refresh: refreshCwIcon,
  };
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly analytics = inject(PublicAnalytics);
  private readonly api = inject(TipApi);
  readonly rigby = inject(RigbyPreferences);
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');

  /** Which Stripe return this is. */
  readonly kind = input<'thanks' | 'cancelled'>('thanks');
  /** Stripe's `{CHECKOUT_SESSION_ID}` from the success URL, already removed from the address bar. */
  readonly sessionId = input<string>();
  /** Back to the coffee challenge, e.g. to try the tip again. */
  readonly leave = output<void>();
  /** Close the drawer. */
  readonly done = output<void>();

  readonly copy = TIP_COPY;
  /** The cancelled view starts as itself rather than flashing "confirming" first. */
  readonly view = linkedSignal<View>(() =>
    this.kind() === 'cancelled' ? 'cancelled' : 'confirming',
  );
  /** Reduced motion or Rigby's own pause: a still pose. */
  readonly still = signal(true);
  readonly showRigby = computed(
    () => this.view() === 'paid' && (this.rigby.enabled() || !this.rigby.declined()),
  );
  private timer: ReturnType<typeof setTimeout> | undefined;
  private stopped = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.stopped = true;
      clearTimeout(this.timer);
    });
    afterNextRender(() => {
      const view = this.document.defaultView;
      this.still.set(
        this.rigby.paused() || !!view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
      );
      if (this.kind() === 'cancelled') {
        this.analytics.track('tip_cancelled', { location: 'coffee-drawer' });
        this.focusHeading();
        return;
      }
      const id = this.sessionId();
      this.focusHeading();
      if (!id || !TIP_SESSION_ID.test(id)) return this.show('slow');
      void this.poll(id, Date.now());
    });
  }

  /** Back to the coffee challenge and the tip. */
  backToCoffee(): void {
    this.leave.emit();
  }

  private async poll(id: string, started: number): Promise<void> {
    const status = await this.api.status(id);
    if (this.stopped) return;
    if (status === 'paid') {
      this.analytics.track('tip_completed', { location: 'coffee-drawer' });
      return this.show('paid');
    }
    if (status === 'failed' || status === 'expired') return this.show('failed');
    // Pending, or the status could not be read: keep confirming, briefly.
    if (Date.now() - started + POLL_MS > GIVE_UP_MS) return this.show('slow');
    this.timer = setTimeout(() => void this.poll(id, started), POLL_MS);
  }

  private show(view: View): void {
    const changed =
      (this.view() === 'confirming' || this.view() === 'slow') !==
      (view === 'confirming' || view === 'slow');
    this.view.set(view);
    // A new heading is a new page state: move the reading position to it.
    if (changed) this.focusHeading();
  }

  /** After the new state renders: an earlier frame can catch the old, removed heading. */
  private focusHeading(): void {
    afterNextRender(() => this.heading()?.nativeElement.focus(), { injector: this.injector });
  }
}
