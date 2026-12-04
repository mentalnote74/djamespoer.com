import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { RouterLink } from '@angular/router';
import { PublicAnalytics } from '../../../services/public-analytics';
import { CoffeeDrawerService } from '../coffee-drawer.service';
import {
  TIP_AMOUNTS,
  TIP_DEFAULT_AMOUNT,
  TIP_MAX_DOLLARS,
  TIP_MIN_DOLLARS,
  TIP_NOTE_MAX,
  validTipAmount,
  type TipErrorType,
  type TipSessionResponse,
} from '../tip-contract';
import { TIP_COPY } from '../tip-copy';

/**
 * SCRUM-245: "Buy James a coffee" inside the Coffee drawer. Amount and note only: card entry
 * happens on Stripe's hosted page, and the Worker decides whether a tip was paid.
 */
@Component({
  selector: 'app-coffee-tip',
  imports: [RouterLink],
  templateUrl: './coffee-tip.html',
  styleUrl: './coffee-tip.scss',
})
export class CoffeeTip {
  private readonly document = inject(DOCUMENT);
  private readonly analytics = inject(PublicAnalytics);
  private readonly drawer = inject(CoffeeDrawerService);
  private readonly otherField = viewChild<ElementRef<HTMLInputElement>>('otherField');
  readonly copy = TIP_COPY.section;
  readonly amounts = TIP_AMOUNTS;
  readonly min = TIP_MIN_DOLLARS;
  readonly max = TIP_MAX_DOLLARS;
  readonly noteMax = TIP_NOTE_MAX;

  readonly choice = signal<number | 'other'>(TIP_DEFAULT_AMOUNT);
  readonly other = signal('');
  readonly note = signal('');
  readonly busy = signal(false);
  readonly otherInvalid = signal(false);
  readonly error = signal<TipErrorType | null>(null);

  readonly dollars = computed(() => {
    const choice = this.choice();
    if (choice !== 'other') return choice;
    return /^\d{1,3}$/.test(this.other()) ? Number(this.other()) : null;
  });
  readonly valid = computed(() => validTipAmount(this.dollars()));
  readonly label = computed(() => {
    if (this.busy()) return this.copy.busy;
    const dollars = this.dollars();
    return dollars !== null && this.valid() ? this.copy.go(dollars) : this.copy.invalid;
  });
  readonly left = computed(() => TIP_NOTE_MAX - this.note().length);
  /** Changes only at 20, 10 and 0 left, so screen readers hear three polite updates, not one per key. */
  readonly nearLimit = computed(() => (this.left() > 20 ? '' : this.copy.countNear(this.left())));
  readonly status = computed(() => {
    const error = this.error();
    return error ? TIP_COPY.errors[error] : this.busy() ? this.copy.busyStatus : '';
  });

  pick(choice: number | 'other'): void {
    this.choice.set(choice);
    this.otherInvalid.set(false);
    this.error.set(null);
  }

  setOther(value: string): void {
    this.other.set(value.trim());
    this.otherInvalid.set(false);
  }

  setNote(value: string): void {
    this.note.set(value.slice(0, TIP_NOTE_MAX));
  }

  /** Terms opens as a page; close the modal drawer so the page is usable. */
  toTerms(): void {
    this.drawer.close();
  }

  async checkout(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy()) return;
    const amount = this.dollars();
    if (amount === null || !validTipAmount(amount)) {
      this.otherInvalid.set(true);
      this.otherField()?.nativeElement.focus();
      return;
    }
    // aria-disabled at once: a double tap can never open two checkout sessions.
    this.busy.set(true);
    this.error.set(null);
    this.analytics.track('tip_start', { location: 'coffee-drawer' });
    let outcome: TipSessionResponse | null = null;
    try {
      const response = await fetch('/api/tip/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount, note: this.note(), idempotencyKey: crypto.randomUUID() }),
      });
      outcome = (await response.json().catch(() => null)) as TipSessionResponse | null;
    } catch {
      outcome = null;
    }
    const url = outcome?.url;
    if (url && url.startsWith('https://checkout.stripe.com/')) {
      // Stay busy: the page is leaving for Stripe.
      this.leaveFor(url);
      return;
    }
    this.busy.set(false);
    this.error.set(outcome?.error ?? 'unavailable');
  }

  /** Stripe's hosted Checkout page. */
  leaveFor(url: string): void {
    this.document.location.assign(url);
  }
}
