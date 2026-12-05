// SCRUM-130 / SCRUM-158: the "Buy James a coffee" tip contract, shared by the Coffee drawer and
// the Worker so both validate the same rules. No secrets and no Stripe SDK live here.

/** Suggested amounts in whole US dollars; $5 is preselected. */
export const TIP_AMOUNTS = [3, 5, 10, 25] as const;
export const TIP_DEFAULT_AMOUNT = 5;
/** $3 minimum discourages card testing; $500 maximum stops fat-finger mistakes. */
export const TIP_MIN_DOLLARS = 3;
export const TIP_MAX_DOLLARS = 500;
export const TIP_NOTE_MAX = 280;

/** What the thanks page may learn about a Checkout Session, and nothing more. */
export type TipStatus = 'paid' | 'pending' | 'failed' | 'expired';
export type TipErrorType =
  | 'invalid_request'
  | 'rate_limited'
  | 'unavailable'
  | 'not_found';

export interface TipSessionRequest {
  /** Whole US dollars. */
  amount: number;
  note?: string;
  /** One random key per checkout attempt; a double submit reuses it. */
  idempotencyKey: string;
}
export interface TipSessionResponse {
  url?: string;
  error?: TipErrorType;
}
export interface TipStatusResponse {
  status?: TipStatus;
  error?: TipErrorType;
}

export function validTipAmount(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= TIP_MIN_DOLLARS &&
    value <= TIP_MAX_DOLLARS
  );
}

/** Plain text only: drop control characters except line breaks and tabs, then trim. */
export function cleanTipNote(value: unknown): string | null {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') return null;
  // eslint-disable-next-line no-control-regex
  const note = value.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g, '').trim();
  return note.length <= TIP_NOTE_MAX ? note : null;
}

export const TIP_IDEMPOTENCY_KEY = /^[A-Za-z0-9-]{16,64}$/;
/** Stripe Checkout Session IDs, test or live. */
export const TIP_SESSION_ID = /^cs_(?:test|live)_[A-Za-z0-9]{10,200}$/;
