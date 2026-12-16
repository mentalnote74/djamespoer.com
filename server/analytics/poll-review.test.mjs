import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, rm } from 'node:fs/promises';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { build } from 'esbuild';

const output = 'tmp/unit/poll-review.mjs';
await build({
  entryPoints: ['server/analytics/az-review.ts'], outfile: output,
  bundle: true, format: 'esm', platform: 'node', logLevel: 'error',
});
const { collectPoll, reviewPolls } = await import('../../' + output);
await rm(output);

test('poll counts accumulate by public page, placement, question and option; only owner can read', async () => {
  const db = new DatabaseSync(':memory:');
  db.exec(await readFile('server/auth/migrations/0001_accounts.sql', 'utf8'));
  db.exec(await readFile('server/auth/migrations/0003_polls.sql', 'utf8'));
  const now = Date.now();
  for (const role of ['member', 'owner']) {
    db.prepare('INSERT INTO users VALUES (?, ?, ?, ?, ?)').run(role, role + '@example.test', role, role, now);
    const hash = createHash('sha256').update(role).digest('hex');
    db.prepare('INSERT INTO sessions VALUES (?, ?, ?, ?, ?)').run(hash, role, now, now + 100000, now);
  }
  let allow = true;
  const env = {
    ACCOUNTS: { prepare(sql) {
      const stmt = db.prepare(sql);
      return { bind(...args) {
        return {
          first: async () => stmt.get(...args) ?? null,
          all: async () => ({ results: stmt.all(...args) }),
          run: async () => ({ meta: stmt.run(...args) }),
        };
      } };
    } },
    AUTH_LIMITER: { limit: async () => ({ success: allow }) },
  };
  const origin = 'https://djamespoer.com';
  const event = { poll: 'az-clarity', revision: '1', page: '/a-z', placement: 'early', question: 'clarity', option: '' };
  const submit = (payload, source = origin) => {
    const body = JSON.stringify(payload);
    return collectPoll(new Request(origin + '/api/polls/events', {
      method: 'POST', body, headers: {
        Origin: source, 'Content-Type': 'application/json', 'Content-Length': String(Buffer.byteLength(body)),
      },
    }), env);
  };
  const read = (role) => reviewPolls(new Request(origin + '/api/polls/review', {
    headers: role ? { Cookie: '__Host-djp_session=' + role } : {},
  }), env);

  assert.equal((await submit(event)).status, 204);
  assert.equal((await submit(event)).status, 204);
  assert.equal((await submit({ ...event, option: 'clear' })).status, 204);
  assert.equal((await submit({ ...event, placement: 'late' })).status, 204);
  assert.equal((await submit({ poll: 'homepage-feedback', revision: '1', page: '/', placement: 'default',
    question: 'helpfulness', option: 'found' })).status, 204);
  assert.equal((await submit({ ...event, page: '/c-private-example' })).status, 400);
  assert.equal((await submit({ ...event, option: 'free text' })).status, 400);
  assert.equal((await submit(event, 'https://example.test')).status, 403);
  allow = false;
  assert.equal((await submit(event)).status, 429);
  assert.equal((await read()).status, 401);
  assert.equal((await read('member')).status, 403);

  const owner = await read('owner');
  assert.equal(owner.status, 200);
  assert.equal(owner.headers.get('Cache-Control'), 'private, no-store');
  const { rows } = await owner.json();
  assert.equal(rows.length, 4);
  assert.equal(rows.find(row => row.placement === 'early' && !row.option).count, 2);
  assert.equal(rows.find(row => row.page === '/').option, 'found');
  assert.equal(rows.find(row => row.placement === 'late').count, 1);
  db.close();
});
