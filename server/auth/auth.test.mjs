// SCRUM-252: the /api/auth/* routes against the real migration on node:sqlite (a D1 stand-in),
// with a fake clock, a captured mailer, a fake rate limiter and stubbed WebAuthn verification.
// Required by SCRUM-251's release gates: token expiry and single use, the identical reply for
// unknown addresses, the Origin/CSRF check, session revocation, owner-only actions and limits.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir, readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';

await mkdir('tmp/unit', { recursive: true });
await build({
  entryPoints: ['server/auth/auth.ts'],
  outfile: 'tmp/unit/auth.mjs',
  bundle: true,
  format: 'esm',
  platform: 'node',
  logLevel: 'error',
});
const { handleAuth, authorize, sha256, LINK_TTL_MS, SESSION_TTL_MS, LINKS_PER_EMAIL } =
  await import('../../tmp/unit/auth.mjs');
// Every migration, in order, as D1 applies them.
const schema = [
  await readFile('server/auth/migrations/0001_accounts.sql', 'utf8'),
  await readFile('server/auth/migrations/0002_comments.sql', 'utf8'),
].join('\n');

const origin = 'https://djamespoer.com';
const T0 = Date.UTC(2026, 11, 5, 12);

/** D1's prepare/bind/first/all/run/batch over node:sqlite. */
function d1() {
  const db = new DatabaseSync(':memory:');
  db.exec(schema);
  const statement = (sql, values = []) => ({
    bind: (...next) => statement(sql, next),
    first: async () => db.prepare(sql).get(...values) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...values) }),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...values).changes) } }),
  });
  return {
    raw: db,
    prepare: (sql) => statement(sql),
    batch: async (list) => {
      db.exec('BEGIN');
      try {
        const out = [];
        for (const s of list) out.push(await s.run());
        db.exec('COMMIT');
        return out;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
}

function setup({ limit = () => true } = {}) {
  const clock = { now: T0 };
  const mail = [];
  const db = d1();
  const env = {
    ACCOUNTS: db,
    BREVO_API_KEY: 'test-key',
    AUTH_LIMITER: { limit: async ({ key }) => ({ success: limit(key) }) },
  };
  const deps = {
    now: () => clock.now,
    sendEmail: async (_env, message) => void mail.push(message),
    webauthn: {
      generateAuthenticationOptions: async () => ({ challenge: 'login-challenge-' + clock.now }),
      generateRegistrationOptions: async () => ({ challenge: 'register-challenge-' + clock.now }),
      // The real library calls expectedChallenge with the challenge in clientDataJSON.
      verifyAuthenticationResponse: async ({ response, expectedChallenge, credential }) => {
        if (!(await expectedChallenge(response.challenge))) throw Error('challenge');
        return { verified: true, authenticationInfo: { newCounter: credential.counter + 1 } };
      },
      verifyRegistrationResponse: async ({ response, expectedChallenge }) => {
        if (!(await expectedChallenge(response.challenge))) throw Error('challenge');
        return {
          verified: true,
          registrationInfo: {
            credential: {
              id: response.id,
              publicKey: new Uint8Array([1, 2, 3]),
              counter: 0,
              transports: ['internal'],
            },
          },
        };
      },
    },
  };
  const call = (path, { body, method = 'POST', headers = {}, cookie } = {}) =>
    handleAuth(
      new Request(origin + path, {
        method,
        headers: {
          ...(method === 'POST' ? { Origin: origin, 'Content-Type': 'application/json' } : {}),
          ...(cookie ? { Cookie: cookie } : {}),
          'CF-Connecting-IP': '203.0.113.7',
          ...headers,
        },
        body: method === 'POST' ? JSON.stringify(body ?? {}) : undefined,
      }),
      env,
      deps,
    );
  const tokenFrom = (message) => /#token=([A-Za-z0-9_-]{43})/.exec(message.text)[1];
  /** Requests a link and confirms it, returning the session cookie. */
  async function signIn(email = 'visitor@example.test') {
    await call('/api/auth/email/start', { body: { email } });
    const response = await call('/api/auth/email/verify', { body: { token: tokenFrom(mail.at(-1)) } });
    assert.equal(response.status, 200);
    return { cookie: response.headers.get('Set-Cookie').split(';')[0], body: await response.json() };
  }
  return { clock, mail, db, env, deps, call, tokenFrom, signIn };
}

test('an emailed link signs up a new visitor once, then signs them in', async () => {
  const t = setup();
  const start = await t.call('/api/auth/email/start', { body: { email: ' Visitor@Example.test ' } });
  assert.equal(start.status, 202);
  assert.equal(t.mail.length, 1);
  assert.equal(t.mail[0].to, 'visitor@example.test');
  assert.match(t.mail[0].text, /^https:\/\/djamespoer\.com\/sign-in\/link#token=/m);
  const verify = await t.call('/api/auth/email/verify', { body: { token: t.tokenFrom(t.mail[0]) } });
  assert.equal(verify.status, 200);
  const body = await verify.json();
  assert.deepEqual(body, {
    user: { displayName: 'New member', email: 'visitor@example.test', role: 'member' },
    created: true,
    method: 'email',
  });
  const cookie = verify.headers.get('Set-Cookie');
  assert.match(cookie, /^__Host-djp_session=[A-Za-z0-9_-]{43}; Path=\/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax$/);
  const second = await t.signIn('visitor@example.test');
  assert.equal(second.body.created, false);
  assert.equal(t.db.raw.prepare('SELECT COUNT(*) AS n FROM users').get().n, 1);
});

test('SCRUM-272: sign-in links never point at a non-canonical host', async () => {
  const t = setup();
  const other = 'https://djamespoer-com.djamespoer.workers.dev';
  const refused = await handleAuth(
    new Request(other + '/api/auth/email/start', {
      method: 'POST',
      headers: { Origin: other, 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.7' },
      body: JSON.stringify({ email: 'visitor@example.test' }),
    }),
    t.env,
    t.deps,
  );
  assert.equal(refused.status, 503);
  assert.equal(t.mail.length, 0);
  assert.equal(t.db.raw.prepare('SELECT COUNT(*) AS n FROM login_tokens').get().n, 0);
  const www = 'https://www.djamespoer.com';
  await handleAuth(
    new Request(www + '/api/auth/email/start', {
      method: 'POST',
      headers: { Origin: www, 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.7' },
      body: JSON.stringify({ email: 'visitor@example.test' }),
    }),
    t.env,
    t.deps,
  );
  assert.match(t.mail[0].text, /^https:\/\/djamespoer\.com\/sign-in\/link#token=/m);
});

test('only hashes are stored: no token in login_tokens or sessions', async () => {
  const t = setup();
  const { cookie } = await t.signIn();
  const token = t.tokenFrom(t.mail[0]);
  const sessionToken = cookie.split('=')[1];
  const dump = JSON.stringify([
    t.db.raw.prepare('SELECT * FROM login_tokens').all(),
    t.db.raw.prepare('SELECT * FROM sessions').all(),
    t.db.raw.prepare('SELECT * FROM auth_events').all(),
  ]);
  assert.ok(!dump.includes(token) && !dump.includes(sessionToken));
  assert.ok(dump.includes(await sha256(token)) && dump.includes(await sha256(sessionToken)));
  assert.ok(!JSON.stringify(t.db.raw.prepare('SELECT * FROM auth_events').all()).includes('@'));
});

test('a link works once', async () => {
  const t = setup();
  await t.call('/api/auth/email/start', { body: { email: 'once@example.test' } });
  const token = t.tokenFrom(t.mail[0]);
  assert.equal((await t.call('/api/auth/email/verify', { body: { token } })).status, 200);
  const again = await t.call('/api/auth/email/verify', { body: { token } });
  assert.equal(again.status, 410);
  assert.deepEqual(await again.json(), { error: 'link_used' });
  assert.equal(again.headers.get('Set-Cookie'), null);
});

test('a link expires after 15 minutes', async () => {
  const t = setup();
  await t.call('/api/auth/email/start', { body: { email: 'late@example.test' } });
  const token = t.tokenFrom(t.mail[0]);
  t.clock.now += LINK_TTL_MS;
  const late = await t.call('/api/auth/email/verify', { body: { token } });
  assert.equal(late.status, 410);
  assert.deepEqual(await late.json(), { error: 'link_expired' });
  const forged = await t.call('/api/auth/email/verify', { body: { token: 'x'.repeat(43) } });
  assert.deepEqual(await forged.json(), { error: 'link_invalid' });
});

test('the reply is identical for an existing account and an unknown address', async () => {
  const t = setup();
  await t.signIn('member@example.test');
  const known = await t.call('/api/auth/email/start', { body: { email: 'member@example.test' } });
  const unknown = await t.call('/api/auth/email/start', { body: { email: 'nobody@example.test' } });
  assert.equal(known.status, unknown.status);
  assert.deepEqual([...known.headers].sort(), [...unknown.headers].sort());
  assert.equal(await known.text(), await unknown.text());
  // Both addresses get the same email; only its owner can see it.
  assert.equal(t.mail.at(-1).text.replace(/#token=\S+/, ''), t.mail.at(-2).text.replace(/#token=\S+/, ''));
});

test('per-address limit: same reply, no more email', async () => {
  const t = setup();
  const replies = [];
  for (let i = 0; i < LINKS_PER_EMAIL + 2; i++)
    replies.push(await (await t.call('/api/auth/email/start', { body: { email: 'flood@example.test' } })).text());
  assert.equal(new Set(replies).size, 1);
  assert.equal(t.mail.length, LINKS_PER_EMAIL);
  t.clock.now += LINK_TTL_MS;
  await t.call('/api/auth/email/start', { body: { email: 'flood@example.test' } });
  assert.equal(t.mail.length, LINKS_PER_EMAIL + 1, 'expired links free the address again');
});

test('per-IP limit returns 429 before any work', async () => {
  const keys = [];
  const t = setup({ limit: (key) => (keys.push(key), keys.length <= 1) });
  assert.equal((await t.call('/api/auth/email/start', { body: { email: 'a@example.test' } })).status, 202);
  const limited = await t.call('/api/auth/email/start', { body: { email: 'b@example.test' } });
  assert.equal(limited.status, 429);
  assert.deepEqual(await limited.json(), { error: 'rate_limited' });
  assert.equal(t.mail.length, 1);
  assert.deepEqual(keys, ['email-start:203.0.113.7', 'email-start:203.0.113.7']);
  assert.equal((await t.call('/api/auth/email/verify', { body: { token: 'x'.repeat(43) } })).status, 429);
  assert.equal((await t.call('/api/auth/passkey/login/options')).status, 429);
});

test('Origin/CSRF: cross-site, missing Origin, form posts and GETs change nothing', async () => {
  const t = setup();
  const { cookie } = await t.signIn();
  const attempts = [
    { headers: { Origin: 'https://evil.example' } },
    { headers: { Origin: 'null' } },
    { headers: { Origin: '' } },
    { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } },
    { headers: { 'Content-Type': 'text/plain' } },
  ];
  for (const attempt of attempts) {
    const response = await t.call('/api/auth/sign-out-everywhere', { cookie, ...attempt });
    assert.equal(response.status, 403, JSON.stringify(attempt));
  }
  assert.equal((await t.call('/api/auth/sign-out-everywhere', { cookie, method: 'GET' })).status, 405);
  const start = await t.call('/api/auth/email/start', {
    body: { email: 'x@example.test' },
    headers: { Origin: 'https://evil.example' },
  });
  assert.equal(start.status, 403);
  assert.equal(t.mail.length, 1);
  const session = await (await t.call('/api/auth/session', { method: 'GET', cookie })).json();
  assert.equal(session.user.email, 'visitor@example.test', 'still signed in');
});

test('sessions: renewed on use, and revoked by sign-out and sign-out-everywhere', async () => {
  const t = setup();
  const a = await t.signIn();
  const b = await t.signIn();
  t.clock.now += SESSION_TTL_MS - 60_000;
  const renewed = await t.call('/api/auth/session', { method: 'GET', cookie: a.cookie });
  assert.match(renewed.headers.get('Set-Cookie'), /Max-Age=2592000/);
  t.clock.now += 120_000;
  assert.equal((await (await t.call('/api/auth/session', { method: 'GET', cookie: a.cookie })).json()).user.email, 'visitor@example.test');
  assert.equal((await (await t.call('/api/auth/session', { method: 'GET', cookie: b.cookie })).json()).user, null, 'unused session expired');

  const c = await t.signIn();
  const out = await t.call('/api/auth/sign-out', { cookie: c.cookie });
  assert.match(out.headers.get('Set-Cookie'), /Max-Age=0/);
  assert.equal((await (await t.call('/api/auth/session', { method: 'GET', cookie: c.cookie })).json()).user, null);
  assert.equal((await (await t.call('/api/auth/session', { method: 'GET', cookie: a.cookie })).json()).user.role, 'member');

  const d = await t.signIn();
  assert.equal((await t.call('/api/auth/sign-out-everywhere', { cookie: d.cookie })).status, 200);
  for (const cookie of [a.cookie, d.cookie])
    assert.equal((await (await t.call('/api/auth/session', { method: 'GET', cookie })).json()).user, null);
  assert.equal(t.db.raw.prepare('SELECT COUNT(*) AS n FROM sessions').get().n, 0);
  assert.equal((await t.call('/api/auth/profile', { cookie: d.cookie, body: { displayName: 'X' } })).status, 401);
});

test('owner-only actions: authorize() refuses members and signed-out visitors', async () => {
  const t = setup();
  const member = await t.signIn('member@example.test');
  const owner = await t.signIn('owner@example.test');
  t.db.raw.prepare("UPDATE users SET role = 'owner' WHERE email = 'owner@example.test'").run();
  const req = (cookie) => new Request(origin + '/api/comments/moderate', { headers: cookie ? { Cookie: cookie } : {} });
  const anonymous = await authorize(req(), t.env, 'owner', t.deps);
  assert.equal(anonymous.status, 401);
  const refused = await authorize(req(member.cookie), t.env, 'owner', t.deps);
  assert.equal(refused.status, 403);
  assert.deepEqual(await refused.json(), { error: 'forbidden' });
  assert.equal((await authorize(req(member.cookie), t.env, 'member', t.deps)).user.role, 'member');
  assert.equal((await authorize(req(owner.cookie), t.env, 'owner', t.deps)).user.role, 'owner');
  // A role can't be granted from the browser: the profile route ignores anything but the name.
  await t.call('/api/auth/profile', { cookie: member.cookie, body: { displayName: 'M', role: 'owner' } });
  assert.equal((await authorize(req(member.cookie), t.env, 'owner', t.deps)).status, 403);
});

test('passkeys: add, sign in once per challenge, rename, remove; only your own', async () => {
  const t = setup();
  const { cookie } = await t.signIn();
  const options = await (await t.call('/api/auth/passkey/register/options', { cookie })).json();
  const added = await t.call('/api/auth/passkey/register/verify', {
    cookie,
    body: { response: { id: 'cred-1', challenge: options.challenge }, nickname: ' My  phone ' },
  });
  assert.deepEqual((await added.json()).passkeys.map((p) => p.nickname), ['My phone']);
  assert.equal((await t.call('/api/auth/passkey/register/verify', {
    cookie,
    body: { response: { id: 'cred-2', challenge: options.challenge } },
  })).status, 400, 'a registration challenge is single use');

  const login = await (await t.call('/api/auth/passkey/login/options')).json();
  const signedIn = await t.call('/api/auth/passkey/login/verify', {
    body: { response: { id: 'cred-1', challenge: login.challenge } },
  });
  assert.equal(signedIn.status, 200);
  assert.deepEqual(await signedIn.json(), {
    user: { displayName: 'New member', email: 'visitor@example.test', role: 'member' },
    created: false,
    method: 'passkey',
  });
  const replay = await t.call('/api/auth/passkey/login/verify', {
    body: { response: { id: 'cred-1', challenge: login.challenge } },
  });
  assert.equal(replay.status, 400, 'a login challenge is single use');
  assert.equal(replay.headers.get('Set-Cookie'), null);

  const other = await t.signIn('other@example.test');
  assert.equal((await t.call('/api/auth/passkey/remove', { cookie: other.cookie, body: { id: 'cred-1' } })).status, 404);
  assert.equal((await t.call('/api/auth/passkey/rename', { cookie: other.cookie, body: { id: 'cred-1', nickname: 'mine' } })).status, 404);
  const renamed = await t.call('/api/auth/passkey/rename', { cookie, body: { id: 'cred-1', nickname: 'Laptop' } });
  assert.equal((await renamed.json()).passkeys[0].nickname, 'Laptop');
  const removed = await t.call('/api/auth/passkey/remove', { cookie, body: { id: 'cred-1' } });
  assert.deepEqual((await removed.json()).passkeys, []);
});

test('deleting an account needs confirmation, then removes everything that names it', async () => {
  const t = setup();
  const { cookie } = await t.signIn('gone@example.test');
  const options = await (await t.call('/api/auth/passkey/register/options', { cookie })).json();
  await t.call('/api/auth/passkey/register/verify', { cookie, body: { response: { id: 'c', challenge: options.challenge } } });
  assert.equal((await t.call('/api/auth/delete-account', { cookie, body: {} })).status, 400);
  const deleted = await t.call('/api/auth/delete-account', { cookie, body: { confirm: 'delete' } });
  assert.equal(deleted.status, 200);
  assert.match(deleted.headers.get('Set-Cookie'), /Max-Age=0/);
  for (const table of ['users', 'passkeys', 'sessions', 'login_tokens'])
    assert.equal(t.db.raw.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n, 0, table);
  assert.equal(t.db.raw.prepare('SELECT COUNT(*) AS n FROM auth_events WHERE user_id IS NOT NULL').get().n, 0);
});

test('profile names are cleaned and bounded; bad input is refused', async () => {
  const t = setup();
  const { cookie } = await t.signIn();
  const ok = await t.call('/api/auth/profile', { cookie, body: { displayName: '  Ada\u0000  Lovelace ' } });
  assert.equal((await ok.json()).user.displayName, 'Ada Lovelace');
  assert.equal((await t.call('/api/auth/profile', { cookie, body: { displayName: 'x'.repeat(51) } })).status, 400);
  assert.equal((await t.call('/api/auth/email/start', { body: { email: 'not-an-email' } })).status, 400);
  assert.equal((await t.call('/api/auth/nope')).status, 404);
});
