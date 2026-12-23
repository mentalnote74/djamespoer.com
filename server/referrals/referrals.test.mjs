// SCRUM-417: /api/referrals against the real migrations on node:sqlite (a D1 stand-in), with a
// fake clock, a captured notifier and an in-memory bucket. Covers sign-in, field limits,
// plain text, rate limits, publishing on send, the recipient email and owner-only revoking.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir, readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';

await mkdir('tmp/unit', { recursive: true });
for (const [entry, out] of [
  ['server/referrals/referrals.ts', 'referrals.mjs'],
  ['server/auth/auth.ts', 'auth-for-referrals.mjs'],
  ['src/app/content/application-intro.ts', 'application-intro-for-referrals.mjs'],
]) {
  await build({ entryPoints: [entry], outfile: 'tmp/unit/' + out, bundle: true, format: 'esm', platform: 'node', logLevel: 'error' });
}
const { handleReferrals, BURST } = await import('../../tmp/unit/referrals.mjs');
const { sha256 } = await import('../../tmp/unit/auth-for-referrals.mjs');
const { parseApplicationHomepage, introParagraphs } = await import('../../tmp/unit/application-intro-for-referrals.mjs');
const schema = (
  await Promise.all(
    ['0001_accounts', '0002_comments', '0004_referrals', '0005_referral_recipients'].map(name =>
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
  recipientName: 'Dana Recruiter',
  recipientEmail: 'Dana@Acme.example',
  role: 'Senior Accessibility Engineer',
  company: 'Acme Health',
  note,
  sourceCode: 'c-w8n4',
};

test('a signed-out visitor cannot refer', async () => {
  const { refer } = setup();
  const { response } = await refer(undefined, valid);
  assert.equal(response.status, 401);
});

test('sending publishes the card, emails the recipient and tells the owner, with no approval', async () => {
  const { user, refer, sent, objects, db } = setup();
  const cookie = await user('Pat Example');
  const { response, json } = await refer(cookie, { ...valid, note: '  <b>' + note + '</b>\n\n ' });
  assert.equal(response.status, 201);
  assert.equal(json.referral.status, 'approved');
  assert.equal(json.referral.emailed, true);
  assert.match(json.referral.code, /^c-[0-9a-f]{16}$/);
  assert.equal(json.referral.note, '<b>' + note + '</b>');

  const code = json.referral.code;
  const page = parseApplicationHomepage(JSON.parse(objects.get(code + '.json')), code);
  assert.ok(page, 'the published record passes the worker parser');
  assert.equal(page.fallback, 'c-w8n4');
  assert.equal(page.intro.subtitle, 'Referred by Pat Example (user-1@example.test)*');
  assert.deepEqual(introParagraphs(page.intro.children), [
    ['Hi Dana Recruiter,'],
    ['<b>' + note + '</b>'],
    ['For: Senior Accessibility Engineer at Acme Health'],
  ]);
  assert.deepEqual(page.sections['before-contact'].links, [{ label: 'Privacy policy', href: '/privacy-policy#referrals' }]);

  const [toRecipient, toOwner] = sent;
  assert.equal(toRecipient.to, 'dana@acme.example');
  assert.match(toRecipient.subject, /Pat Example \(user-1@example\.test\)/);
  assert.match(toRecipient.text, new RegExp('/' + code));
  assert.equal(toOwner.to, 'djamespoer@djamespoer.com');

  const row = db.prepare('SELECT user_id, session_hash, emailed_at FROM referrals').get();
  assert.equal(row.user_id, 'user-1');
  assert.match(row.session_hash, /^[0-9a-f]{64}$/, 'the sending session is on record');
  assert.ok(row.emailed_at);
});

test('each field is held to its limits', async () => {
  const { user, refer } = setup();
  const cookie = await user('Pat Example');
  for (const [field, value] of [
    ['note', 'Too short.'], ['note', 'x'.repeat(501)], ['role', 'x'], ['company', 'x'.repeat(81)],
    ['recipientName', 'x'], ['recipientEmail', 'not-an-email'],
  ]) {
    const { response, json } = await refer(cookie, { ...valid, [field]: value });
    assert.equal(response.status, 400);
    assert.equal(json.field, field);
  }
});

test('an unpublished source code falls back to the default homepage', async () => {
  const { user, refer, objects } = setup();
  const { json } = await refer(await user('Pat Example'), { ...valid, sourceCode: 'c-notreal' });
  assert.equal(JSON.parse(objects.get(json.referral.code + '.json')).fallback, null);
});

test('members are rate limited; the owner is not', async () => {
  const { user, refer } = setup();
  const cookie = await user('Pat Example');
  for (let i = 0; i < BURST.count; i++) assert.equal((await refer(cookie, valid)).response.status, 201);
  assert.equal((await refer(cookie, valid)).response.status, 429);
  const owner = await user('James', 'owner');
  for (let i = 0; i <= BURST.count; i++) assert.equal((await refer(owner, valid)).response.status, 201);
});

test('only the owner sees who sent each referral and can revoke a card', async () => {
  const { user, refer, call, objects } = setup();
  const member = await user('Pat Example');
  const owner = await user('James', 'owner');
  const { json } = await refer(member, valid);
  const id = json.referral.id;
  const code = json.referral.code;

  assert.equal((await call(`/api/referrals/${id}/revoke`, { cookie: member })).status, 403);
  assert.equal((await call(`/api/referrals/${id}/approve`, { cookie: owner })).status, 404, 'no approval step');
  assert.equal((await call('/api/referrals/review', { method: 'GET', cookie: member })).status, 403);

  const review = await (await call('/api/referrals/review', { method: 'GET', cookie: owner })).json();
  assert.equal(review.referrals[0].referrer, 'Pat Example');
  assert.equal(review.referrals[0].referrerEmail, 'user-1@example.test');

  assert.equal((await call(`/api/referrals/${id}/revoke`, { cookie: owner })).status, 200);
  assert.equal(objects.has(code + '.json'), false, 'revoking unpublishes');
  assert.equal((await call(`/api/referrals/${id}/revoke`, { cookie: owner })).status, 404);

  const mine = await (await call('/api/referrals/mine', { method: 'GET', cookie: member })).json();
  assert.equal(mine.referrals[0].status, 'revoked');
  assert.equal(mine.referrals[0].referrer, undefined);
});

test('a cross-site post is refused', async () => {
  const { user, call } = setup();
  const cookie = await user('Pat Example');
  const response = await call('/api/referrals', { cookie, body: valid, headers: { Origin: 'https://evil.example' } });
  assert.equal(response.status, 403);
});
