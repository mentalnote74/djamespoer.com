// SCRUM-417: /api/referrals against the real migrations on node:sqlite (a D1 stand-in), with a
// fake clock, a captured notifier and an in-memory bucket. Covers sign-in, field limits,
// plain text, rate limits, publishing on send with no sign-in, the recipient email and owner-only revoking.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir, readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';

await mkdir('tmp/unit', { recursive: true });
for (const [entry, out] of [
  ['server/referrals/referrals.ts', 'referrals.mjs'],
  ['server/auth/auth.ts', 'auth-for-referrals.mjs'],
  ['server/homepage/application-homepage.ts', 'application-homepage-for-referrals.mjs'],
  ['src/app/content/application-intro.ts', 'application-intro-for-referrals.mjs'],
]) {
  await build({ entryPoints: [entry], outfile: 'tmp/unit/' + out, bundle: true, format: 'esm', platform: 'node', logLevel: 'error' });
}
const { handleReferrals, BURST } = await import('../../tmp/unit/referrals.mjs');
const { applicationHomepageResponse, referralCardResponse } = await import('../../tmp/unit/application-homepage-for-referrals.mjs');
const { sha256 } = await import('../../tmp/unit/auth-for-referrals.mjs');
const { parseApplicationHomepage, introParagraphs } = await import('../../tmp/unit/application-intro-for-referrals.mjs');
const schema = (
  await Promise.all(
    ['0001_accounts', '0002_comments', '0004_referrals', '0005_referral_recipients', '0006_open_referrals'].map(name =>
      readFile(`server/auth/migrations/${name}.sql`, 'utf8'),
    ),
  )
).join('\n');

const origin = 'https://djamespoer.com';
const T0 = Date.UTC(2026, 11, 23, 18);
const MINUTE = 60_000;
const note = 'James led accessibility remediation on our insurance platform; he would be a strong fit here.';

function setup() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;' + schema);
  const statement = (sql, values = []) => ({
    bind: (...next) => statement(sql, next),
    first: async () => db.prepare(sql).get(...values) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...values) }),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...values).changes) } }),
  });
  const objects = new Map();
  const bucket = {
    put: async (key, value) => void objects.set(key, value),
    delete: async (key) => void objects.delete(key),
  };
  const clock = { now: T0 };
  const sent = [];
  let codes = 0;
  const env = { ACCOUNTS: { prepare: (sql) => statement(sql) }, BREVO_API_KEY: 'test-key', HOMEPAGE_APPLICATIONS: bucket };
  const deps = {
    now: () => clock.now,
    notify: async (_env, message) => void sent.push(message),
    randomHex: () => (++codes).toString(16).padStart(16, '0'),
  };
  let n = 0;
  async function user(name, role = 'member') {
    const id = `user-${++n}`;
    const token = `token-${n}`;
    db.prepare('INSERT INTO users (id, email, display_name, role, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(id, `${id}@example.test`, name, role, T0);
    db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at, last_seen_at) VALUES (?, ?, ?, ?, ?)')
      .run(await sha256(token), id, T0, T0 + 30 * 24 * 60 * MINUTE, T0);
    return `__Host-djp_session=${token}`;
  }
  const call = (path, { body, method = 'POST', cookie, headers = {} } = {}) =>
    handleReferrals(
      new Request(origin + path, {
        method,
        headers: {
          'CF-Connecting-IP': '203.0.113.7',
          ...(method === 'POST' ? { Origin: origin, 'Content-Type': 'application/json' } : {}),
          ...(cookie ? { Cookie: cookie } : {}),
          ...headers,
        },
        body: method === 'POST' ? JSON.stringify(body ?? {}) : undefined,
      }),
      env,
      deps,
      () => {},
    );
  const refer = async (cookie, body) => {
    const response = await call('/api/referrals', { cookie, body });
    return { response, json: await response.json() };
  };
  return { clock, sent, objects, user, call, refer, db };
}

const valid = {
  referrerName: 'Pat Example',
  referrerEmail: 'Pat@Example.test',
  recipientName: 'Dana Recruiter',
  recipientEmail: 'Dana@Acme.example',
  role: 'Senior Accessibility Engineer',
  company: 'Acme Health',
  note,
  sourceCode: 'c-w8n4',
};

test('anyone can refer without signing in: card published, recipient emailed, owner told', async () => {
  const { refer, sent, objects, db } = setup();
  const { response, json } = await refer(undefined, { ...valid, note: '  <b>' + note + '</b>\n\n ' });
  assert.equal(response.status, 201);
  assert.equal(json.referral.status, 'approved');
  assert.equal(json.referral.emailed, true);
  assert.match(json.referral.code, /^c-[0-9a-f]{16}$/);
  assert.equal(json.referral.note, '<b>' + note + '</b>');

  const code = json.referral.code;
  const page = parseApplicationHomepage(JSON.parse(objects.get(code + '.json')), code);
  assert.ok(page, 'the published record passes the worker parser');
  assert.equal(page.fallback, 'c-w8n4');
  assert.equal(page.intro.subtitle, 'Referred by Pat Example (pat@example.test)');
  assert.deepEqual(introParagraphs(page.intro.children), [
    ['Hi Dana Recruiter,'],
    ['<b>' + note + '</b>'],
    ['For: Senior Accessibility Engineer at Acme Health'],
  ]);

  const [toRecipient, toOwner] = sent;
  assert.equal(toRecipient.to, 'dana@acme.example');
  assert.match(toRecipient.subject, /Pat Example \(pat@example\.test\)/);
  assert.match(toRecipient.text, new RegExp('/' + code));
  assert.equal(toOwner.to, 'djamespoer@djamespoer.com');

  const row = db.prepare('SELECT user_id, ip_hash, emailed_at FROM referrals').get();
  assert.equal(row.user_id, null);
  assert.match(row.ip_hash, /^[0-9a-f]{64}$/, 'the sending connection is on record');
  assert.ok(row.emailed_at);
});

test('a signed-in sender is linked to their account and session', async () => {
  const { user, refer, db } = setup();
  await refer(await user('Pat Example'), valid);
  const row = db.prepare('SELECT user_id, session_hash FROM referrals').get();
  assert.equal(row.user_id, 'user-1');
  assert.match(row.session_hash, /^[0-9a-f]{64}$/);
});

test('each field is held to its limits', async () => {
  const { refer } = setup();
  for (const [field, value] of [
    ['note', 'Hi.'], ['note', 'x'.repeat(501)], ['role', 'x'], ['company', 'x'.repeat(81)],
    ['recipientName', 'x'], ['recipientEmail', 'not-an-email'], ['referrerName', ''], ['referrerEmail', 'nope'],
  ]) {
    const { response, json } = await refer(undefined, { ...valid, [field]: value });
    assert.equal(response.status, 400);
    assert.equal(json.field, field);
  }
});

test('an unpublished source code falls back to the default homepage', async () => {
  const { refer, objects } = setup();
  const { json } = await refer(undefined, { ...valid, sourceCode: 'c-notreal' });
  assert.equal(JSON.parse(objects.get(json.referral.code + '.json')).fallback, null);
});

test('each connection is rate limited; the signed-in owner is not', async () => {
  const { user, refer } = setup();
  for (let i = 0; i < BURST.count; i++) assert.equal((await refer(undefined, valid)).response.status, 201);
  assert.equal((await refer(undefined, valid)).response.status, 429);
  const owner = await user('James', 'owner');
  for (let i = 0; i <= BURST.count; i++) assert.equal((await refer(owner, valid)).response.status, 201);
});

test('only the owner sees sent referrals and can revoke a card', async () => {
  const { user, refer, call, objects } = setup();
  const member = await user('Pat Example');
  const owner = await user('James', 'owner');
  const { json } = await refer(undefined, valid);
  const id = json.referral.id;
  const code = json.referral.code;

  assert.equal((await call(`/api/referrals/${id}/revoke`, { cookie: member })).status, 403);
  assert.equal((await call(`/api/referrals/${id}/approve`, { cookie: owner })).status, 404, 'no approval step');
  assert.equal((await call('/api/referrals/review', { method: 'GET' })).status, 401);
  assert.equal((await call('/api/referrals/review', { method: 'GET', cookie: member })).status, 403);

  const review = await (await call('/api/referrals/review', { method: 'GET', cookie: owner })).json();
  assert.equal(review.referrals[0].referrer, 'Pat Example');
  assert.equal(review.referrals[0].referrerEmail, 'pat@example.test');

  assert.equal((await call(`/api/referrals/${id}/revoke`, { cookie: owner })).status, 200);
  assert.equal(objects.has(code + '.json'), false, 'revoking unpublishes');
  assert.equal((await call(`/api/referrals/${id}/revoke`, { cookie: owner })).status, 404);
});

test('a cross-site post is refused', async () => {
  const { call } = setup();
  const response = await call('/api/referrals', { body: valid, headers: { Origin: 'https://evil.example' } });
  assert.equal(response.status, 403);
});

test('every card is crawlable, and only referral records load by code', async () => {
  const code = 'c-0123456789abcdef';
  const robotsAndLookup = async subtitle => {
    const card = {
      code,
      fallback: 'c-p3h7',
      intro: {
        title: 'D. James Poer',
        subtitle,
        children: ['A note.'],
        actions: [
          { label: 'See the work', href: '/work/djamespoer', icon: 'arrow' },
          { label: 'Email me', href: 'mailto:djamespoer@djamespoer.com', icon: 'mail' },
        ],
      },
    };
    const text = JSON.stringify(card);
    const response = await applicationHomepageResponse(
      new Request(origin + '/' + code, { method: 'HEAD' }),
      code,
      { fetch: async () => new Response(null) },
      { get: async () => ({ size: text.length, text: async () => text }) },
    );
    assert.ok(response, 'the card is served');
    const lookup = await referralCardResponse(
      new Request(origin + '/api/referrals/card/' + code),
      { get: async () => ({ size: text.length, text: async () => text }) },
    );
    return [response.headers.get('X-Robots-Tag'), lookup.status];
  };
  assert.deepEqual(await robotsAndLookup('Referred by Pat Example (pat@example.test)'), [null, 200]);
  assert.deepEqual(await robotsAndLookup('Hello, Example Company'), [null, 404], 'employer records are not served by code');
});
