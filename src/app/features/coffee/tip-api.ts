import { DOCUMENT } from '@angular/common';
import { Injectable, inject, isDevMode } from '@angular/core';
import type {
  TipErrorType,
  TipSessionRequest,
  TipSessionResponse,
  TipStatus,
  TipStatusResponse,
} from './tip-contract';

/** Where checkout sends the visitor next, or why it can't. */
export type TipCheckout = { url: string } | { error: TipErrorType };

/**
 * The one boundary between the tip UI and the Worker. Components never call fetch themselves,
 * so the dev server can swap in a stand-in that shows every state without Stripe.
 */
@Injectable({
  providedIn: 'root',
  useFactory: () => (isDevMode() ? new TipStandIn() : new WorkerTipApi()),
})
export abstract class TipApi {
  abstract createSession(request: TipSessionRequest): Promise<TipCheckout>;
  /** The Worker's verified status, or null when it could not be read. */
  abstract status(sessionId: string): Promise<TipStatus | null>;
}

/** Production: the Worker's /api/tip endpoints, which talk to Stripe. */
export class WorkerTipApi extends TipApi {
  async createSession(request: TipSessionRequest): Promise<TipCheckout> {
    try {
      const response = await fetch('/api/tip/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      });
      const body = (await response.json().catch(() => null)) as TipSessionResponse | null;
      // Only Stripe's hosted page is ever followed.
      if (body?.url?.startsWith('https://checkout.stripe.com/')) return { url: body.url };
      return { error: body?.error ?? 'unavailable' };
    } catch {
      return { error: 'unavailable' };
    }
  }

  async status(sessionId: string): Promise<TipStatus | null> {
    try {
      const response = await fetch('/api/tip/session/' + encodeURIComponent(sessionId), {
        headers: { Accept: 'application/json' },
      });
      const body = (await response.json().catch(() => null)) as TipStatusResponse | null;
      return body?.status ?? null;
    } catch {
      return null;
    }
  }
}

/** Every outcome the stand-in can play, picked with `?tip-demo=<state>` on the dev server. */
export const TIP_DEMO_STATES = [
  'paid',
  'pending',
  'slow',
  'failed',
  'expired',
  'rate_limited',
  'unavailable',
] as const;
export type TipDemoState = (typeof TIP_DEMO_STATES)[number];

/**
 * Dev server only: no network, no Stripe. Checkout "returns" straight to Home's Coffee drawer with
 * a fake test-mode session ID that encodes the chosen state, so each return state can be opened
 * directly too, e.g. /?coffee=thanks&session_id=cs_test_demopending000.
 */
export class TipStandIn extends TipApi {
  private readonly document = inject(DOCUMENT);
  private readonly polls = new Map<string, number>();

  private demo(): TipDemoState {
    const asked = new URLSearchParams(this.document.location?.search ?? '').get('tip-demo');
    return (TIP_DEMO_STATES as readonly string[]).includes(asked ?? '')
      ? (asked as TipDemoState)
      : 'paid';
  }

  async createSession(_request: TipSessionRequest): Promise<TipCheckout> {
    await new Promise((resolve) => setTimeout(resolve, 600));
    const state = this.demo();
    if (state === 'rate_limited' || state === 'unavailable') return { error: state };
    return { url: '/?coffee=thanks&session_id=cs_test_demo' + state.replace('_', '') + '000' };
  }

  async status(sessionId: string): Promise<TipStatus | null> {
    await new Promise((resolve) => setTimeout(resolve, 400));
    const state = /^cs_test_demo([a-z]+)000$/.exec(sessionId)?.[1];
    const count = (this.polls.get(sessionId) ?? 0) + 1;
    this.polls.set(sessionId, count);
    switch (state) {
      case 'paid':
        return 'paid';
      case 'pending':
        // Confirms on the third poll, like a slow webhook.
        return count >= 3 ? 'paid' : 'pending';
      case 'slow':
        return 'pending';
      case 'failed':
        return 'failed';
      case 'expired':
        return 'expired';
      default:
        return null;
    }
  }
}
