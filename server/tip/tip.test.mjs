// SCRUM-244 / SCRUM-247: the tip endpoints with a fake Stripe client, a locally generated
// webhook signing secret, an in-memory KV and a fake send_email binding. No Stripe account used.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';
import { randomBytes, randomUUID } from 'node:crypto';
await mkdir('tmp/unit', { recursive: true });
await build({
  entryPoints: ['server/tip/tip.ts'],
  outfile: 'tmp/unit/tip.mjs',
  bundle: true,
  format: 'esm',
  platform: 'node',
});
const { handleTip, stripeSignature, stripeClient } = await import('../../tmp/unit/tip.mjs');

const origin = 'https://djamespoer.com';
const secret = 'whsec_' + randomBytes(24).toString('base64url');
const NOW = 1796400000;
function setup(overrides = {}) {
  const created = [];
  const kv = new Map();
  const mail = [];
  const sessions = new Map();
  const stripe = {
    async createCheckoutSession(params, key) {
      created.push({ params, key });
      return { url: 'https://checkout.stripe.com/c/pay/cs_test_' + created.length };
    },
    async retrieveCheckoutSession(id) {
      return sessions.get(id) ?? null;
    },
    ...overrides.stripe,
  };
  const env = {
    STRIPE_SECRET_KEY: 'sk_test_fake',
    STRIPE_WEBHOOK_SECRET: secret,
    TIP_EVENTS: {
      get: async (k) => kv.get(k) ?? null,
      put: async (k, v, o) => void kv.set(k, { v, ttl: o.expirationTtl }),
    },
    TIP_LIMITER: { limit: async () => ({ success: true }) },
    TIP_EMAIL: { send: async (m) => void mail.push(m) },
    TIP_EMAIL_TO: 'owner@example.test',
    ...overrides.env,
  };
  const deps = { stripe: () => stripe, now: () => NOW };
  return { created, kv, mail, sessions, env, deps };
}
const post = (body, headers = {}) =>
  new Request(origin + '/api/tip/session', {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
const key = randomUUID();

test('creates a Checkout Session with cents, the note in metadata and the idempotency key', async () => {
  const t = setup();
  const response = await handleTip(post({ amount: 5, note: ' Loved\u0007 the cookie hunt ', idempotencyKey: key }), t.env, t.deps);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { url: 'https://checkout.stripe.com/c/pay/cs_test_1' });
  const { params, key: sent } = t.created[0];
  assert.equal(sent, 'coffee-tip-' + key);
  assert.equal(params.get('mode'), 'payment');
  assert.equal(params.get('line_items[0][price_data][unit_amount]'), '500');
  assert.equal(params.get('line_items[0][price_data][currency]'), 'usd');
  assert.equal(params.get('metadata[note]'), 'Loved the cookie hunt');
  assert.equal(params.get('metadata[purpose]'), 'coffee-tip');
  assert.equal(params.get('success_url'), origin + '/?coffee=thanks&session_id={CHECKOUT_SESSION_ID}');
  assert.equal(params.get('cancel_url'), origin + '/?coffee=cancelled');
  assert.equal(params.has('payment_intent_data[statement_descriptor]'), false);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
});

test('rejects bad amounts, notes, keys, origins and content types', async () => {
  const t = setup();
  for (const body of [
    { amount: 2, idempotencyKey: key },
    { amount: 501, idempotencyKey: key },
    { amount: 5.5, idempotencyKey: key },
    { amount: '5', idempotencyKey: key },
    { amount: 5, note: 'x'.repeat(281), idempotencyKey: key },
    { amount: 5, note: 7, idempotencyKey: key },
    { amount: 5, idempotencyKey: 'short' },
    { amount: 5 },
  ])
    assert.equal((await handleTip(post(body), t.env, t.deps)).status, 400, JSON.stringify(body));
  assert.equal((await handleTip(post('{not json'), t.env, t.deps)).status, 400);
  assert.equal((await handleTip(post({ amount: 5, idempotencyKey: key }, { Origin: 'https://evil.test' }), t.env, t.deps)).status, 403);
  assert.equal((await handleTip(post({ amount: 5, idempotencyKey: key }, { 'Content-Type': 'text/plain' }), t.env, t.deps)).status, 415);
  assert.equal((await handleTip(post({ amount: 500, note: 'x'.repeat(280), idempotencyKey: key }), t.env, t.deps)).status, 200);
  assert.equal(t.created.length, 1);
});

test('rate-limits session creation per IP and fails closed without keys', async () => {
  const seen = [];
  const t = setup({ env: { TIP_LIMITER: { limit: async (o) => (seen.push(o.key), { success: false }) } } });
  const response = await handleTip(post({ amount: 5, idempotencyKey: key }, { 'CF-Connecting-IP': '203.0.113.9' }), t.env, t.deps);
  assert.equal(response.status, 429);
  assert.deepEqual(seen, ['tip:203.0.113.9']);
  assert.equal(t.created.length, 0);
  const u = setup({ env: { STRIPE_SECRET_KEY: undefined } });
  assert.equal((await handleTip(post({ amount: 5, idempotencyKey: key }), u.env, u.deps)).status, 503);
});

test('a live key never runs outside production', async () => {
  const t = setup({ env: { STRIPE_SECRET_KEY: 'sk_live_fake' } });
  const preview = new Request('https://preview.djamespoer-com.workers.dev/api/tip/session', {
    method: 'POST',
    headers: { Origin: 'https://preview.djamespoer-com.workers.dev', 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount: 5, idempotencyKey: key }),
  });
  assert.equal((await handleTip(preview, t.env, t.deps)).status, 503);
  assert.equal(t.created.length, 0);
});

test('a Stripe failure or a non-Stripe checkout URL is never handed to the browser', async () => {
  const t = setup({ stripe: { createCheckoutSession: async () => ({ url: 'https://evil.test/pay' }) } });
  const response = await handleTip(post({ amount: 5, idempotencyKey: key }), t.env, t.deps);
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'unavailable' });
});

test('status comes from Stripe, maps to paid, pending, failed or expired, and says nothing else', async () => {
  const t = setup();
  const base = { mode: 'payment', amount_total: 500, currency: 'usd', metadata: { purpose: 'coffee-tip', note: 'hi' } };
  const cases = {
    cs_test_paid0000001: [{ status: 'complete', payment_status: 'paid' }, 'paid'],
    cs_test_pend0000001: [{ status: 'complete', payment_status: 'unpaid' }, 'pending'],
    cs_test_open0000001: [{ status: 'open', payment_status: 'unpaid' }, 'failed'],
    cs_test_expd0000001: [{ status: 'expired', payment_status: 'unpaid' }, 'expired'],
  };
  for (const [id, [fields]] of Object.entries(cases)) t.sessions.set(id, { id, ...base, ...fields });
  for (const [id, [, expected]] of Object.entries(cases)) {
    const response = await handleTip(new Request(origin + '/api/tip/session/' + id), t.env, t.deps);
    assert.deepEqual(await response.json(), { status: expected });
  }
  t.sessions.set('cs_test_other000001', { id: 'x', status: 'complete', payment_status: 'paid', metadata: {} });
  assert.equal((await handleTip(new Request(origin + '/api/tip/session/cs_test_other000001'), t.env, t.deps)).status, 404);
  assert.equal((await handleTip(new Request(origin + '/api/tip/session/cs_test_missing0001'), t.env, t.deps)).status, 404);
  assert.equal((await handleTip(new Request(origin + '/api/tip/session/../../v1/charges'), t.env, t.deps)).status, 404);
  assert.equal((await handleTip(new Request(origin + '/api/tip/session/pi_123'), t.env, t.deps)).status, 400);
});

const event = (id, overrides = {}) => ({
  id,
  type: 'checkout.session.completed',
  created: NOW - 5,
  data: {
    object: {
      id: 'cs_test_abc',
      mode: 'payment',
      status: 'complete',
      payment_status: 'paid',
      amount_total: 1000,
      currency: 'usd',
      livemode: false,
      payment_intent: 'pi_123abc',
      customer_details: { name: 'Tipper Name', email: 'tipper@example.test' },
      metadata: { purpose: 'coffee-tip', note: 'Great site' },
    },
  },
  ...overrides,
});
async function hook(body, { at = NOW, signer = secret, header } = {}) {
  const raw = JSON.stringify(body);
  const signature = header ?? `t=${at},v1=${await stripeSignature(signer, at, raw)}`;
  return new Request(origin + '/api/tip/webhook', {
    method: 'POST',
    headers: { 'Stripe-Signature': signature, 'Content-Type': 'application/json' },
    body: raw,
  });
}

test('a signed paid checkout emails James once, without the tipper\u2019s name or email', async () => {
  const t = setup();
  const first = await handleTip(await hook(event('evt_1')), t.env, t.deps);
  assert.equal(first.status, 200);
  assert.equal(t.mail.length, 1);
  const [mail] = t.mail;
  assert.equal(mail.from, 'tips@djamespoer.com');
  assert.equal(mail.to, 'owner@example.test');
  assert.equal(mail.subject, 'Coffee tip: $10.00');
  assert.match(mail.text, /Amount: \$10\.00/);
  assert.match(mail.text, /Note: Great site/);
  assert.match(mail.text, /https:\/\/dashboard\.stripe\.com\/test\/payments\/pi_123abc/);
  assert.doesNotMatch(mail.text, /Tipper|tipper@/);
  assert.equal(t.kv.get('tip-event:evt_1').ttl, 604800);
  // Replay of the same event: acknowledged, no second email.
  const replay = await handleTip(await hook(event('evt_1')), t.env, t.deps);
  assert.equal(replay.status, 200);
  assert.equal(t.mail.length, 1);
});

test('unsigned, tampered, stale and wrong-secret webhooks are rejected', async () => {
  const t = setup();
  const raw = JSON.stringify(event('evt_2'));
  const good = `t=${NOW},v1=${await stripeSignature(secret, NOW, raw)}`;
  const tampered = new Request(origin + '/api/tip/webhook', {
    method: 'POST',
    headers: { 'Stripe-Signature': good },
    body: raw.replace('1000', '100000'),
  });
  const requests = [
    await hook(event('evt_2'), { header: '' }),
    tampered,
    await hook(event('evt_2'), { at: NOW - 301 }),
    await hook(event('evt_2'), { signer: 'whsec_other' }),
    await hook(event('evt_2'), { header: `t=${NOW},v0=abc` }),
  ];
  for (const request of requests) assert.equal((await handleTip(request, t.env, t.deps)).status, 400);
  assert.equal(t.mail.length, 0);
  assert.equal(t.kv.size, 0);
  assert.equal((await handleTip(new Request(origin + '/api/tip/webhook'), t.env, t.deps)).status, 405);
});

test('other events, unpaid sessions and other Stripe purposes send nothing', async () => {
  const t = setup();
  await handleTip(await hook(event('evt_3', { type: 'checkout.session.expired' })), t.env, t.deps);
  const unpaid = event('evt_4');
  unpaid.data.object.payment_status = 'unpaid';
  await handleTip(await hook(unpaid), t.env, t.deps);
  const other = event('evt_5');
  other.data.object.metadata = {};
  await handleTip(await hook(other), t.env, t.deps);
  assert.equal(t.mail.length, 0);
  assert.equal(t.kv.size, 3);
});

test('a failed email is not recorded, so Stripe retries it; no store fails closed', async () => {
  let fail = true;
  const t = setup({ env: { TIP_EMAIL: { send: async () => { if (fail) throw Error('down'); } } } });
  assert.equal((await handleTip(await hook(event('evt_6')), t.env, t.deps)).status, 500);
  assert.equal(t.kv.size, 0);
  fail = false;
  assert.equal((await handleTip(await hook(event('evt_6')), t.env, t.deps)).status, 200);
  assert.equal(t.kv.size, 1);
  const u = setup({ env: { TIP_EVENTS: undefined } });
  assert.equal((await handleTip(await hook(event('evt_7')), u.env, u.deps)).status, 503);
});

test('the REST client posts form data with the idempotency header and secret key', async () => {
  const calls = [];
  const client = stripeClient('sk_test_fake', async (url, init) => {
    calls.push({ url, init });
    return url.endsWith('missing') ? new Response('{}', { status: 404 }) : Response.json({ url: 'https://checkout.stripe.com/x', id: 'cs_test_1' });
  });
  await client.createCheckoutSession(new URLSearchParams({ mode: 'payment' }), 'coffee-tip-k');
  assert.equal(calls[0].url, 'https://api.stripe.com/v1/checkout/sessions');
  assert.equal(calls[0].init.headers['Idempotency-Key'], 'coffee-tip-k');
  assert.equal(calls[0].init.headers.Authorization, 'Bearer sk_test_fake');
  assert.equal(calls[0].init.body, 'mode=payment');
  assert.equal(await client.retrieveCheckoutSession('missing'), null);
});
