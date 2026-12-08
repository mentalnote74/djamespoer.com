// SCRUM-253: the /api/comments/* routes against the real migrations on node:sqlite (a D1
// stand-in), with a fake clock and a captured notifier. Covers who sees what, approval,
// deletion rights, plain-text cleaning, limits, the Origin check and account deletion.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir, readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';

await mkdir('tmp/unit', { recursive: true });
await build({
  entryPoints: ['server/comments/comments.ts'],
  outfile: 'tmp/unit/comments.mjs',
  bundle: true,
  format: 'esm',
  platform: 'node',
  logLevel: 'error',
});
await build({
  entryPoints: ['server/auth/auth.ts'],
  outfile: 'tmp/unit/auth-for-comments.mjs',
  bundle: true,
  format: 'esm',
  platform: 'node',
  logLevel: 'error',
});
const { handleComments, BURST } = await import('../../tmp/unit/comments.mjs');
const { handleAuth, sha256 } = await import('../../tmp/unit/auth-for-comments.mjs');
const schema = [
  await readFile('server/auth/migrations/0001_accounts.sql', 'utf8'),
  await readFile('server/auth/migrations/0002_comments.sql', 'utf8'),
].join('\n');

const origin = 'https://djamespoer.com';
const slug = 'the-tyranny-of-good-enough';
const T0 = Date.UTC(2026, 11, 5, 12);
const MINUTE = 60_000;

function d1() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;' + schema);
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

function setup() {
  const clock = { now: T0 };
  const sent = [];
  const waits = [];
  const db = d1();
  const env = { ACCOUNTS: db, BREVO_API_KEY: 'test-key' };
  const deps = { now: () => clock.now, notify: async (_env, message) => void sent.push(message) };
  let n = 0;
  /** A user with a live session; returns its cookie. */
  async function user(name, role = 'member') {
    const id = `user-${++n}`;
    const token = `token-${n}`;
    db.raw
      .prepare('INSERT INTO users (id, email, display_name, role, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(id, `${id}@example.test`, name, role, T0);
    db.raw
      .prepare(
        'INSERT INTO sessions (token_hash, user_id, created_at, expires_at, last_seen_at) VALUES (?, ?, ?, ?, ?)',
      )
      .run(await sha256(token), id, T0, T0 + 30 * 24 * 60 * MINUTE, T0);
    return `__Host-djp_session=${token}`;
  }
  const call = (path, { body, method = 'POST', cookie, headers = {} } = {}) =>
    handleComments(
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
      (promise) => waits.push(promise),
    );
  const thread = async (cookie) =>
    (await call(`/api/comments/${slug}`, { method: 'GET', cookie })).json();
  const postComment = async (cookie, body) => {
    const response = await call(`/api/comments/${slug}`, { cookie, body: { body } });
    return { response, json: await response.json() };
  };
  return { clock, sent, waits, db, env, deps, user, call, thread, postComment };
}

test('a reader comment waits for approval: only its author and the owner see it', async () => {
  const t = setup();
  const ada = await t.user('Ada');
  const bob = await t.user('Bob');
  const james = await t.user('James', 'owner');
  const { response, json } = await t.postComment(ada, 'Great piece.');
  assert.equal(response.status, 201);
  assert.equal(json.comment.status, 'pending');
  assert.equal(json.comment.mine, true);
  await Promise.all(t.waits);
  assert.equal(t.sent.length, 1);
  assert.equal(t.sent[0].to, 'djamespoer@djamespoer.com');
  assert.match(t.sent[0].text, /Great piece\./);

  assert.deepEqual((await t.thread()).comments, []);
  assert.deepEqual((await t.thread(bob)).comments, []);
  assert.equal((await t.thread(ada)).comments[0].status, 'pending');
  const owner = await t.thread(james);
  assert.deepEqual(owner.viewer, { signedIn: true, owner: true });
  assert.equal(owner.comments.length, 1);

  const pending = await (await t.call('/api/comments/pending', { method: 'GET', cookie: james })).json();
  assert.deepEqual(pending, { pending: [{ slug, count: 1 }] });
  const id = json.comment.id;
  assert.equal((await t.call(`/api/comments/${id}/approve`, { cookie: ada })).status, 403);
  assert.equal((await t.call(`/api/comments/${id}/approve`, { cookie: james })).status, 200);
  const publicThread = await t.thread();
  assert.deepEqual(publicThread.viewer, { signedIn: false, owner: false });
  assert.deepEqual(
    publicThread.comments.map(({ author, body, status, mine }) => ({ author, body, status, mine })),
    [{ author: 'Ada', body: 'Great piece.', status: 'approved', mine: false }],
  );
});

test('signed-out public lists may be cached briefly; signed-in ones never', async () => {
  const t = setup();
  const ada = await t.user('Ada');
  const open = await t.call(`/api/comments/${slug}`, { method: 'GET' });
  assert.equal(open.headers.get('Cache-Control'), 'public, max-age=60');
  assert.equal(open.headers.get('Vary'), 'Cookie');
  const mine = await t.call(`/api/comments/${slug}`, { method: 'GET', cookie: ada });
  assert.equal(mine.headers.get('Cache-Control'), 'no-store');
});

test('the owner posts without waiting and is not rate limited', async () => {
  const t = setup();
  const james = await t.user('James', 'owner');
  for (let i = 0; i < BURST.count + 2; i++)
    assert.equal((await t.postComment(james, `Note ${i}`)).json.comment.status, 'approved');
  await Promise.all(t.waits);
  assert.equal(t.sent.length, 0);
});

test('authors delete their own comments; nobody else but the owner can', async () => {
  const t = setup();
  const ada = await t.user('Ada');
  const bob = await t.user('Bob');
  const james = await t.user('James', 'owner');
  const first = (await t.postComment(ada, 'One')).json.comment.id;
  const second = (await t.postComment(ada, 'Two')).json.comment.id;
  assert.equal((await t.call(`/api/comments/${first}/delete`, { cookie: bob })).status, 404);
  assert.equal((await t.call(`/api/comments/${first}/delete`)).status, 401);
  assert.equal((await t.call(`/api/comments/${first}/delete`, { cookie: ada })).status, 200);
  assert.equal((await t.call(`/api/comments/${second}/delete`, { cookie: james })).status, 200);
  assert.equal(t.db.raw.prepare('SELECT COUNT(*) AS n FROM comments').get().n, 0);
});

test('plain text only, cleaned, within 2,000 characters, on a real article', async () => {
  const t = setup();
  const ada = await t.user('Ada');
  const html = await t.postComment(ada, '  <b>bold</b>\u0007 and\r\n\r\n\r\n\r\nmore  ');
  assert.equal(html.json.comment.body, '<b>bold</b> and\n\nmore');
  assert.equal((await t.postComment(ada, '   \n  ')).json.error, 'empty');
  t.clock.now += 11 * MINUTE;
  assert.equal((await t.postComment(ada, '🙂'.repeat(2000))).response.status, 201);
  assert.equal((await t.postComment(ada, 'x'.repeat(2001))).json.error, 'too_long');
  const nowhere = await t.call('/api/comments/not-an-article', { cookie: ada, body: { body: 'Hi' } });
  assert.equal(nowhere.status, 404);
  assert.equal((await t.call('/api/comments/not-an-article', { method: 'GET' })).status, 404);
});

test('three comments per ten minutes, twenty a day, per account', async () => {
  const t = setup();
  const ada = await t.user('Ada');
  for (let i = 0; i < 3; i++) assert.equal((await t.postComment(ada, `c${i}`)).response.status, 201);
  assert.equal((await t.postComment(ada, 'c3')).response.status, 429);
  let posted = 3;
  while (posted < 20) {
    t.clock.now += 11 * MINUTE;
    for (let i = 0; i < 3 && posted < 20; i++, posted++)
      assert.equal((await t.postComment(ada, `d${posted}`)).response.status, 201);
  }
  t.clock.now += 11 * MINUTE;
  assert.equal((await t.postComment(ada, 'one too many')).response.status, 429);
});

test('signed out, cross-site or malformed writes are refused', async () => {
  const t = setup();
  const ada = await t.user('Ada');
  assert.equal((await t.postComment(undefined, 'Hi')).response.status, 401);
  const crossSite = await t.call(`/api/comments/${slug}`, {
    cookie: ada,
    body: { body: 'Hi' },
    headers: { Origin: 'https://evil.example' },
  });
  assert.equal(crossSite.status, 403);
  assert.equal((await t.call(`/api/comments/${slug}/approve`, { cookie: ada })).status, 404);
  assert.equal((await t.call('/api/comments/pending', { method: 'GET', cookie: ada })).status, 403);
  assert.equal((await t.call(`/api/comments/${slug}?x=1`, { method: 'GET' })).status, 400);
  assert.equal(
    (await t.call(`/api/comments/${slug}`, { method: 'DELETE', cookie: ada })).status,
    405,
  );
});

test('a renamed reader is renamed on every comment, and a deleted account takes its comments', async () => {
  const t = setup();
  const ada = await t.user('Ada');
  const james = await t.user('James', 'owner');
  const id = (await t.postComment(ada, 'Hello')).json.comment.id;
  await t.call(`/api/comments/${id}/approve`, { cookie: james });
  t.db.raw.prepare("UPDATE users SET display_name = 'Ada L.' WHERE display_name = 'Ada'").run();
  assert.equal((await t.thread()).comments[0].author, 'Ada L.');
  const deleted = await handleAuth(
    new Request(origin + '/api/auth/delete-account', {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: ada },
      body: JSON.stringify({ confirm: 'delete' }),
    }),
    t.env,
  );
  assert.equal(deleted.status, 200);
  assert.deepEqual((await t.thread()).comments, []);
});

test('without the database binding the API says unavailable', async () => {
  const response = await handleComments(new Request(`${origin}/api/comments/${slug}`), {});
  assert.equal(response.status, 503);
});

test('SCRUM-273: only the owner is marked, nobody can take the owner name, and a rename goes back to moderation', async () => {
  const t = setup();
  const ada = await t.user('Ada');
  const james = await t.user('D. James Poer', 'owner');
  const id = (await t.postComment(ada, 'Hello')).json.comment.id;
  await t.call(`/api/comments/${id}/approve`, { cookie: james });
  t.clock.now += MINUTE;
  await t.postComment(james, 'Thanks, Ada.');
  assert.deepEqual(
    (await t.thread()).comments.map(({ author, owner }) => ({ author, owner })),
    [
      { author: 'Ada', owner: false },
      { author: 'D. James Poer', owner: true },
    ],
  );
  const rename = (cookie, displayName) =>
    handleAuth(
      new Request(origin + '/api/auth/profile', {
        method: 'POST',
        headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({ displayName }),
      }),
      t.env,
    );
  for (const name of ['D. James Poer', 'd james poer', 'JAMES POER (official)', 'Jarnes Pоer', 'Jámes  P0er']) {
    const refused = await rename(ada, name);
    assert.equal(refused.status, 400, name);
    assert.deepEqual(await refused.json(), { error: 'name_reserved' });
  }
  assert.equal((await rename(ada, 'James')).status, 200);
  assert.deepEqual(
    (await t.thread()).comments.map(({ author }) => author),
    ['D. James Poer'],
  );
  const pending = (await t.thread(james)).comments.find((comment) => comment.id === id);
  assert.deepEqual([pending.author, pending.status], ['James', 'pending']);
  assert.equal((await rename(james, 'D. James Poer')).status, 200);
  assert.equal((await t.thread()).comments.length, 1);
});

test('case-study threads share moderation without mixing with article or work history threads', async () => {
  const t = setup();
  const reader = await t.user('Reader');
  const owner = await t.user('James', 'owner');
  const path = '/api/comments/case-study-tcc';
  const post = await t.call(path, { cookie: reader, body: { body: 'Useful case study.' } });
  assert.equal(post.status, 201);
  const { comment } = await post.json();
  await Promise.all(t.waits);
  assert.match(t.sent[0].text, /https:\/\/djamespoer\.com\/case-studies\/tcc#comments/);
  assert.deepEqual((await t.thread()).comments, []);
  assert.equal((await t.call('/api/comments/tcc', { method: 'GET' })).status, 404);
  assert.equal((await t.call('/api/comments/case-study-unknown', { method: 'GET' })).status, 404);
  assert.equal((await t.call(`/api/comments/${comment.id}/approve`, { cookie: owner })).status, 200);
  const listed = await t.call(path, { method: 'GET' });
  assert.deepEqual((await listed.json()).comments.map(({ body }) => body), ['Useful case study.']);
});
