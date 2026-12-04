import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { DOCUMENT, Location } from '@angular/common';
import { RouterLink } from '@angular/router';
import { PublicAnalytics } from '../../../services/public-analytics';
import { RigbyPreferences } from '../../cookie-preferences/rigby-preferences';
import { CoffeeDrawerService } from '../coffee-drawer.service';
import { TIP_SESSION_ID, type TipStatus, type TipStatusResponse } from '../tip-contract';
import { TIP_COPY } from '../tip-copy';

/** What the page shows. `unknown` never claims a charge either way: the receipt email decides. */
type View = 'confirming' | 'slow' | 'paid' | 'failed' | 'cancelled';
const POLL_MS = 2000;
/** "Polls briefly": about 20 seconds, then the receipt email is the final word. */
const GIVE_UP_MS = 20000;

/**
 * SCRUM-246: where Stripe returns a visitor. The redirect is never proof of payment: the thanks
 * page asks the Worker, which asks Stripe. Rigby's thank-you shows only on a verified payment.
 */
@Component({
  selector: 'app-coffee-return',
  imports: [RouterLink],
  templateUrl: './coffee-return.html',
  styleUrl: './coffee-return.scss',
})
export class CoffeeReturn {
  private readonly document = inject(DOCUMENT);
  private readonly location = inject(Location);
  private readonly analytics = inject(PublicAnalytics);
  private readonly drawer = inject(CoffeeDrawerService);
  readonly rigby = inject(RigbyPreferences);
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');

  /** Route data: which return page this is. */
  readonly kind = input<'thanks' | 'cancelled'>('thanks');
  /** Stripe's `{CHECKOUT_SESSION_ID}` on the success URL, bound from the query string. */
  readonly session_id = input<string>();

  readonly copy = TIP_COPY;
  readonly view = signal<View>('confirming');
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
        this.view.set('cancelled');
        this.analytics.track('tip_cancelled', { location: 'page-content' });
        this.focusHeading();
        return;
      }
      const id = this.session_id();
      // Read once, then drop the ID from the visible URL; it never reaches analytics.
      if (id !== undefined) this.location.replaceState('/coffee/thanks');
      this.focusHeading();
      if (!id || !TIP_SESSION_ID.test(id)) return this.show('slow');
      void this.poll(id, Date.now());
    });
  }

  /** Reopen the Coffee drawer at the tip. */
  backToCoffee(): void {
    this.drawer.open();
  }

  private async poll(id: string, started: number): Promise<void> {
    let status: TipStatus | undefined;
    try {
      const response = await fetch('/api/tip/session/' + encodeURIComponent(id), {
        headers: { Accept: 'application/json' },
      });
      status = ((await response.json().catch(() => null)) as TipStatusResponse | null)?.status;
    } catch {
      status = undefined;
    }
    if (this.stopped) return;
    if (status === 'paid') {
      this.analytics.track('tip_completed', { location: 'page-content' });
      return this.show('paid');
    }
    if (status === 'failed' || status === 'expired') return this.show('failed');
    // Pending, or the status could not be read: keep confirming, briefly.
    if (Date.now() - started + POLL_MS > GIVE_UP_MS) return this.show('slow');
    this.timer = setTimeout(() => void this.poll(id, started), POLL_MS);
  }

  private show(view: View): void {
    const changed = (this.view() === 'confirming' || this.view() === 'slow') !== (view === 'confirming' || view === 'slow');
    this.view.set(view);
    // A new heading is a new page state: move the reading position to it.
    if (changed) this.focusHeading();
  }

  private focusHeading(): void {
    const view = this.document.defaultView;
    if (view) view.requestAnimationFrame(() => this.heading()?.nativeElement.focus());
  }
}
