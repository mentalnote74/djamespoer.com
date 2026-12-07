import { DOCUMENT, Location } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';
import { PublicAnalytics } from '../../services/public-analytics';

/** Where a Stripe Checkout sent the visitor back, and the session to verify. */
export interface CheckoutReturn {
  kind: 'thanks' | 'cancelled';
  sessionId?: string;
}

/** Eager and tiny: the header opens the drawer; the drawer itself loads on first open. */
@Injectable({ providedIn: 'root' })
export class CoffeeDrawerService {
  private readonly document = inject(DOCUMENT);
  private readonly location = inject(Location);
  private readonly analytics = inject(PublicAnalytics);
  readonly opened = signal(false);
  /** Set while the drawer shows a checkout outcome instead of the coffee challenge. */
  readonly checkout = signal<CheckoutReturn | null>(null);
  private returnTarget: HTMLElement | null = null;

  open(location: 'primary-navigation' | 'page-content' = 'primary-navigation'): void {
    this.returnTarget =
      this.document.activeElement instanceof HTMLElement ? this.document.activeElement : null;
    this.checkout.set(null);
    this.opened.set(true);
    this.analytics.track('coffee_open', { location });
  }

  /**
   * SCRUM-259: Stripe returns to `/?coffee=thanks&session_id=…` or `/?coffee=cancelled`. A
   * checkout outcome is a moment in the visit, not a page to index, so it opens here. Read once,
   * then drop both parameters from the visible URL; the session ID never reaches analytics.
   */
  resumeCheckout(): void {
    const href = this.document.defaultView?.location.href;
    if (!href) return;
    const url = new URL(href);
    const kind = url.searchParams.get('coffee');
    if (kind !== 'thanks' && kind !== 'cancelled') return;
    const sessionId = url.searchParams.get('session_id') ?? undefined;
    url.searchParams.delete('coffee');
    url.searchParams.delete('session_id');
    this.location.replaceState(url.pathname, url.searchParams.toString());
    this.returnTarget = null;
    this.checkout.set({ kind, sessionId });
    this.opened.set(true);
  }

  close(): void {
    this.opened.set(false);
    const target = this.returnTarget;
    this.returnTarget = null;
    queueMicrotask(() => {
      if (target?.isConnected) target.focus();
    });
  }
}
