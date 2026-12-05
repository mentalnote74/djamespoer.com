// SCRUM-244 / SCRUM-247: "Buy James a coffee" tips through Stripe hosted Checkout.
// Design: SCRUM-158. Card data never reaches this Worker: it creates a Checkout Session, reads a
// session's verified status, and accepts Stripe's signed webhook. Stripe is the record of every
// tip; the only thing stored here is each processed webhook event ID (Workers KV, with a TTL).
// Logs hold outcome codes only: never a request body, a note, an amount or a session ID.
import {
  TIP_IDEMPOTENCY_KEY,
  TIP_SESSION_ID,
  cleanTipNote,
  validTipAmount,
  type TipErrorType,
  type TipStatus,
} from '../../src/app/features/coffee/tip-contract';

/** Placeholder copy until the SCRUM-249 dialogue pass is accepted. */
export const TIP_COPY = {
  /** The line item name on Stripe's Checkout page and receipt. */
  productName: 'A coffee for James',
  emailSubject: (amount: string) => `Coffee tip: ${amount}`,
  emailIntro: 'Someone bought you a coffee on djamespoer.com.',
  emailNoNote: '(no note)',
};
/** Marks sessions this feature created, so other Stripe activity is never mistaken for a tip. */
const PURPOSE = 'coffee-tip';
/** Stripe retries a webhook for up to 3 days; remember each event ID for a week. */
const EVENT_TTL_SECONDS = 7 * 24 * 60 * 60;
/** Stripe's default signature tolerance. */
const SIGNATURE_TOLERANCE_SECONDS = 300;
/** Live keys only ever run on production; previews and local runs use test mode. */
const PRODUCTION_HOSTS = new Set(['djamespoer.com', 'www.djamespoer.com']);
const DEFAULT_SENDER = 'tips@djamespoer.com';

export interface TipEventStore {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options: { expirationTtl: number }): Promise<void>;
}
/** Cloudflare's `send_email` binding, structured form. */
export interface TipMailer {
  send(message: { from: string; to: string; subject: string; text: string }): Promise<unknown>;
}
export interface TipEnv {
  /** Worker secret: `npx wrangler secret put STRIPE_SECRET_KEY` (sk_test_…, or a live sk_live_/rk_live_ restricted key). */
  STRIPE_SECRET_KEY?: string;
  /** Worker secret: the webhook endpoint's signing secret (whsec_…). */
  STRIPE_WEBHOOK_SECRET?: string;
  TIP_EVENTS?: TipEventStore;
  TIP_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> };
  TIP_EMAIL?: TipMailer;
  /** Optional override of the sender; it must be on djamespoer.com's Email Routing domain. */
  TIP_EMAIL_FROM?: string;
  /** Worker secret: James's verified Email Routing destination address. */
  TIP_EMAIL_TO?: string;
}

/** The fields of a Checkout Session this Worker reads. */
export interface StripeSession {
  id: string;
  status: 'open' | 'complete' | 'expired' | null;
  payment_status: 'paid' | 'unpaid' | 'no_payment_required';
  mode?: string;
  amount_total?: number | null;
  currency?: string | null;
  livemode?: boolean;
  payment_intent?: string | { id: string } | null;
  metadata?: Record<string, string> | null;
}
export interface StripeClient {
  createCheckoutSession(params: URLSearchParams, idempotencyKey: string): Promise<{ url: string }>;
  /** Null when Stripe has no such session. */
  retrieveCheckoutSession(id: string): Promise<StripeSession | null>;
}
export class StripeError extends Error {
  constructor(readonly status: number) {
    super('stripe_' + status);
  }
}

/** A minimal Stripe REST client: two calls do not justify the SDK in a Worker bundle. */
export function stripeClient(secretKey: string, fetcher: typeof fetch = fetch): StripeClient {
  const call = async (path: string, init: RequestInit = {}): Promise<Response> =>
    fetcher('https://api.stripe.com/v1/' + path, {
      ...init,
      headers: { Authorization: 'Bearer ' + secretKey, ...init.headers },
      signal: AbortSignal.timeout(15000),
    });
  return {
    async createCheckoutSession(params, idempotencyKey) {
      const response = await call('checkout/sessions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Idempotency-Key': idempotencyKey,
        },
        body: params.toString(),
      });
      if (!response.ok) throw new StripeError(response.status);
      const session = (await response.json()) as { url?: unknown };
      if (typeof session.url !== 'string') throw new StripeError(502);
      return { url: session.url };
    },
    async retrieveCheckoutSession(id) {
      const response = await call('checkout/sessions/' + encodeURIComponent(id));
      if (response.status === 404) return null;
      if (!response.ok) throw new StripeError(response.status);
      return (await response.json()) as StripeSession;
    },
  };
}

export interface TipDeps {
  stripe(env: TipEnv): StripeClient;
  /** Unix seconds; injectable for signature-tolerance tests. */
  now(): number;
}
const defaultDeps: TipDeps = {
  stripe: (env) => stripeClient(env.STRIPE_SECRET_KEY!),
  now: () => Math.floor(Date.now() / 1000),
};

function log(fields: Record<string, unknown>): void {
  console.log(JSON.stringify({ event: 'coffee_tip', ...fields }));
}
const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });
const failure = (error: TipErrorType, status: number) => json({ error }, status);

/** Session status for the thanks page. A redirect is never proof of payment. */
export function tipStatus(session: StripeSession): TipStatus {
  if (session.status === 'complete')
    return session.payment_status === 'unpaid' ? 'pending' : 'paid';
  if (session.status === 'expired') return 'expired';
  // Still open: the visitor left or Stripe's page declined the card.
  return 'failed';
}

export function checkoutParams(origin: string, dollars: number, note: string): URLSearchParams {
  const params = new URLSearchParams({
    mode: 'payment',
    submit_type: 'pay',
    // SCRUM-259: back to Home, where the Coffee drawer opens on the outcome. No page of its own.
    success_url: origin + '/?coffee=thanks&session_id={CHECKOUT_SESSION_ID}',
    cancel_url: origin + '/?coffee=cancelled',
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'usd',
    'line_items[0][price_data][unit_amount]': String(dollars * 100),
    'line_items[0][price_data][product_data][name]': TIP_COPY.productName,
    'metadata[purpose]': PURPOSE,
    'payment_intent_data[metadata][purpose]': PURPOSE,
  });
  // The statement descriptor is the account's own DJAMESPOER.COM setting: Stripe rejects a
  // per-session `statement_descriptor` on card charges, and wallets are card charges too.
  if (note) {
    params.set('metadata[note]', note);
    // Also on the payment, so the note sits beside refunds in the Stripe dashboard.
    params.set('payment_intent_data[metadata][note]', note);
  }
  return params;
}

const hex = (bytes: ArrayBuffer) =>
  [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
function sameHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
/** Stripe's v1 scheme: HMAC-SHA256 of `${t}.${rawBody}`, keyed with the endpoint secret. */
export async function stripeSignature(secret: string, timestamp: number, raw: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return hex(await crypto.subtle.sign('HMAC', key, encoder.encode(timestamp + '.' + raw)));
}
export async function verifyStripeSignature(
  raw: string,
  header: string | null,
  secret: string,
  now: number,
): Promise<boolean> {
  if (!header) return false;
  let timestamp = NaN;
  const signatures: string[] = [];
  for (const part of header.split(',')) {
    const [key, value] = part.split('=', 2).map((s) => s.trim());
    if (key === 't' && /^\d+$/.test(value ?? '')) timestamp = Number(value);
    else if (key === 'v1' && value) signatures.push(value);
  }
  if (!Number.isFinite(timestamp) || !signatures.length) return false;
  if (Math.abs(now - timestamp) > SIGNATURE_TOLERANCE_SECONDS) return false;
  const expected = await stripeSignature(secret, timestamp, raw);
  return signatures.some((signature) => sameHex(signature, expected));
}

const money = (cents: number, currency: string) =>
  (currency.toLowerCase() === 'usd' ? '$' : currency.toUpperCase() + ' ') + (cents / 100).toFixed(2);

/** James's tip email: amount, note, time and the Stripe link. Never the tipper's name or email. */
export function tipEmail(session: StripeSession, created: number) {
  const amount = money(session.amount_total ?? 0, session.currency ?? 'usd');
  const intent =
    typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;
  const dashboard =
    'https://dashboard.stripe.com/' + (session.livemode ? '' : 'test/') + 'payments' +
    (intent && /^pi_[A-Za-z0-9]+$/.test(intent) ? '/' + intent : '');
  return {
    subject: TIP_COPY.emailSubject(amount),
    text: [
      TIP_COPY.emailIntro,
      '',
      'Amount: ' + amount,
      'Time: ' + new Date(created * 1000).toISOString(),
      'Note: ' + (session.metadata?.note || TIP_COPY.emailNoNote),
      '',
      'Payment in Stripe: ' + dashboard,
    ].join('\n'),
  };
}

async function createSession(request: Request, env: TipEnv, deps: TipDeps): Promise<Response> {
  const url = new URL(request.url);
  if (request.headers.get('Origin') !== url.origin) return failure('invalid_request', 403);
  if (!request.headers.get('Content-Type')?.startsWith('application/json'))
    return failure('invalid_request', 415);
  const raw = await request.text();
  if (raw.length > 2048) return failure('invalid_request', 413);
  let body: { amount?: unknown; note?: unknown; idempotencyKey?: unknown } | null;
  try {
    body = JSON.parse(raw);
  } catch {
    return failure('invalid_request', 400);
  }
  const note = body && typeof body === 'object' ? cleanTipNote(body.note) : null;
  if (
    !body ||
    note === null ||
    !validTipAmount(body.amount) ||
    typeof body.idempotencyKey !== 'string' ||
    !TIP_IDEMPOTENCY_KEY.test(body.idempotencyKey)
  )
    return failure('invalid_request', 400);
  if (
    env.TIP_LIMITER &&
    !(await env.TIP_LIMITER.limit({ key: 'tip:' + (request.headers.get('CF-Connecting-IP') ?? 'unknown') }))
      .success
  ) {
    log({ route: 'session', outcome: 'rate_limited' });
    return failure('rate_limited', 429);
  }
  try {
    const { url: checkout } = await deps
      .stripe(env)
      .createCheckoutSession(checkoutParams(url.origin, body.amount, note), 'coffee-tip-' + body.idempotencyKey);
    // Only Stripe's hosted page is ever handed to the browser.
    if (new URL(checkout).hostname !== 'checkout.stripe.com') throw new StripeError(502);
    log({ route: 'session', outcome: 'created' });
    return json({ url: checkout });
  } catch (error) {
    log({ route: 'session', outcome: 'stripe_failed', status: error instanceof StripeError ? error.status : 0 });
    return failure('unavailable', 503);
  }
}

async function readStatus(id: string, env: TipEnv, deps: TipDeps): Promise<Response> {
  try {
    const session = await deps.stripe(env).retrieveCheckoutSession(id);
    if (!session || session.metadata?.purpose !== PURPOSE) return failure('not_found', 404);
    return json({ status: tipStatus(session) });
  } catch (error) {
    log({ route: 'status', outcome: 'stripe_failed', status: error instanceof StripeError ? error.status : 0 });
    return failure('unavailable', 503);
  }
}

async function webhook(request: Request, env: TipEnv, deps: TipDeps): Promise<Response> {
  if (!env.STRIPE_WEBHOOK_SECRET || !env.TIP_EVENTS) {
    log({ route: 'webhook', outcome: 'unconfigured' });
    return new Response('Unavailable', { status: 503 });
  }
  if (Number(request.headers.get('Content-Length') ?? 0) > 512 * 1024)
    return new Response('Too large', { status: 413 });
  // Verify against the exact bytes Stripe signed, before parsing anything.
  const raw = await request.text();
  if (
    raw.length > 512 * 1024 ||
    !(await verifyStripeSignature(raw, request.headers.get('Stripe-Signature'), env.STRIPE_WEBHOOK_SECRET, deps.now()))
  ) {
    log({ route: 'webhook', outcome: 'bad_signature' });
    return new Response('Invalid signature', { status: 400 });
  }
  let event: { id?: unknown; type?: unknown; created?: unknown; data?: { object?: StripeSession } };
  try {
    event = JSON.parse(raw);
  } catch {
    return new Response('Invalid payload', { status: 400 });
  }
  if (typeof event.id !== 'string' || !/^evt_[A-Za-z0-9]+$/.test(event.id))
    return new Response('Invalid payload', { status: 400 });
  const key = 'tip-event:' + event.id;
  if (await env.TIP_EVENTS.get(key)) {
    log({ route: 'webhook', outcome: 'duplicate' });
    return json({ received: true });
  }
  const session = event.data?.object;
  if (
    event.type === 'checkout.session.completed' &&
    session?.mode === 'payment' &&
    session.payment_status === 'paid' &&
    session.metadata?.purpose === PURPOSE
  ) {
    if (env.TIP_EMAIL && env.TIP_EMAIL_TO) {
      const created = typeof event.created === 'number' ? event.created : deps.now();
      try {
        await env.TIP_EMAIL.send({ from: env.TIP_EMAIL_FROM || DEFAULT_SENDER, to: env.TIP_EMAIL_TO, ...tipEmail(session, created) });
      } catch {
        // Not recorded as processed, so Stripe's retry sends it again.
        log({ route: 'webhook', outcome: 'email_failed' });
        return new Response('Notification failed', { status: 500 });
      }
      log({ route: 'webhook', outcome: 'tip_notified' });
    } else log({ route: 'webhook', outcome: 'tip_email_unconfigured' });
  } else log({ route: 'webhook', outcome: 'ignored' });
  await env.TIP_EVENTS.put(key, '1', { expirationTtl: EVENT_TTL_SECONDS });
  return json({ received: true });
}

export async function handleTip(
  request: Request,
  env: TipEnv,
  deps: TipDeps = defaultDeps,
): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname === '/api/tip/webhook') {
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });
    return webhook(request, env, deps);
  }
  const status = /^\/api\/tip\/session\/([^/]+)$/.exec(url.pathname);
  if (url.pathname !== '/api/tip/session' && !status) return failure('not_found', 404);
  if (request.method !== (status ? 'GET' : 'POST'))
    return failure('invalid_request', 405);
  if (!env.STRIPE_SECRET_KEY) {
    log({ route: status ? 'status' : 'session', outcome: 'unconfigured' });
    return failure('unavailable', 503);
  }
  if (/^(?:sk|rk)_live_/.test(env.STRIPE_SECRET_KEY) && !PRODUCTION_HOSTS.has(url.hostname))
    return failure('unavailable', 503);
  if (status) {
    if (!TIP_SESSION_ID.test(status[1])) return failure('invalid_request', 400);
    return readStatus(status[1], env, deps);
  }
  return createSession(request, env, deps);
}
