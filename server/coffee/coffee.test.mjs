// SCRUM-233: the Worker handler with Google PageSpeed Insights mocked at the fetch boundary.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';
await mkdir('tmp/unit', { recursive: true });
await build({
  entryPoints: ['server/coffee/coffee.ts'],
  outfile: 'tmp/unit/coffee.mjs',
  bundle: true,
  format: 'esm',
  platform: 'node',
});
const { handleCoffee } = await import('../../tmp/unit/coffee.mjs');
const origin = 'https://djamespoer.com';
const post = (body = { url: 'https://www.tomjohn.design/', tests: ['desktop'] }) =>
  new Request(origin + '/api/coffee', {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
const lhr = (strategy, score = 0.97, chrome = '137.0.0.0') => ({
  lighthouseResult: {
    lighthouseVersion: '13.0.1',
    fetchTime: '2026-12-03T12:00:00.000Z',
    environment: { hostUserAgent: `Mozilla/5.0 HeadlessChrome/${chrome} Safari/537.36`.replace('HeadlessChrome', 'Chrome') },
    configSettings: { formFactor: strategy, locale: 'en-US', throttlingMethod: 'simulate' },
    categories: {
      performance: { score },
      accessibility: { score: 0.94 },
      'best-practices': { score: 1 },
      seo: { score: 1 },
    },
    audits: { 'largest-contentful-paint': { score: 0.9, numericValue: 1200 } },
  },
});
/** Mock PSI: `respond(url, strategy, call)` returns a Response or throws. */
function deps(respond) {
  const calls = [];
  return {
    calls,
    deps: {
      timeoutMs: 1000,
      retryWithinMs: 1000,
      fetch: async (input) => {
        const q = new URL(String(input)).searchParams;
        calls.push(q);
        return respond(q.get('url'), q.get('strategy'), calls.length);
      },
    },
  };
}
const env = { PAGESPEED_API_KEY: 'k' };

test('a challenge runs both sites on the same PSI test and awards a verified verdict', async () => {
  const m = deps((url, strategy) =>
    Response.json(lhr(strategy, url.includes('tomjohn') ? 0.88 : 0.99)),
  );
  const response = await handleCoffee(post(), env, m.deps);
  assert.equal(response.status, 200);
  const r = await response.json();
  assert.equal(r.mode, 'challenge');
  assert.equal(r.comparable, true);
  assert.equal(r.error, undefined);
  assert.equal(r.visitor.desktop.scores.performance, 88);
  assert.equal(r.james.desktop.scores.performance, 99);
  assert.equal(r.james.desktop.chromeVersion, 'Chrome/137');
  assert.equal(r.james.desktop.metrics['largest-contentful-paint'], 1200);
  assert.deepEqual(r.james.desktop.failedAudits, ['largest-contentful-paint']);
  assert.equal(m.calls.length, 2);
  for (const q of m.calls) {
    assert.equal(q.get('strategy'), 'desktop');
    assert.equal(q.get('key'), 'k');
    assert.deepEqual(q.getAll('category'), ['performance', 'accessibility', 'best-practices', 'seo']);
  }
});

test('solo and own-site entries scan only djamespoer.com', async () => {
  for (const body of [
    { mode: 'solo', tests: ['mobile'] },
    { url: 'www.djamespoer.com', tests: ['mobile'] },
  ]) {
    const m = deps((_url, strategy) => Response.json(lhr(strategy)));
    const r = await (await handleCoffee(post(body), env, m.deps)).json();
    assert.equal(r.mode, 'solo');
    assert.equal(r.visitor, null);
    assert.equal(r.james.mobile.scores.seo, 100);
    assert.equal(m.calls.length, 1);
    assert.equal(m.calls[0].get('url'), origin + '/');
  }
});

test('different Chrome majors cannot award a verdict', async () => {
  const m = deps((url, strategy) =>
    Response.json(lhr(strategy, 0.9, url.includes('tomjohn') ? '136.0.0.0' : '137.0.0.0')),
  );
  const r = await (await handleCoffee(post(), env, m.deps)).json();
  assert.equal(r.comparable, false);
  assert.equal(r.error, 'test_mismatch');
});

test('an unreachable visitor site keeps the djamespoer.com run', async () => {
  const m = deps((url, strategy) =>
    url.includes('tomjohn')
      ? Response.json(
          { error: { message: 'Lighthouse returned error: FAILED_DOCUMENT_REQUEST' } },
          { status: 500 },
        )
      : Response.json(lhr(strategy)),
  );
  const r = await (await handleCoffee(post(), env, m.deps)).json();
  assert.equal(r.error, 'unreachable');
  assert.equal(r.visitor, null);
  assert.equal(r.james.desktop.scores.performance, 97);
  assert.equal(m.calls.length, 2, 'an unreachable page is not retried');
});

test('a fast Google failure is retried once; a persistent one is psi_down', async () => {
  const flaky = deps((_url, strategy, call) =>
    call === 1 ? new Response('busy', { status: 500 }) : Response.json(lhr(strategy)),
  );
  const ok = await handleCoffee(post({ mode: 'solo', tests: ['desktop'] }), env, flaky.deps);
  assert.equal(ok.status, 200);
  assert.equal(flaky.calls.length, 2);
  const down = deps(() => new Response('busy', { status: 500 }));
  const r = await handleCoffee(post({ mode: 'solo', tests: ['desktop'] }), env, down.deps);
  assert.equal(r.status, 503);
  assert.equal((await r.json()).error, 'psi_down');
  assert.equal(down.calls.length, 2);
});

test('invalid/private URLs and foreign origins never call Google', async () => {
  const m = deps(() => assert.fail('PSI must not be called'));
  for (const url of ['localhost', 'https://127.0.0.1', 'file:///etc/passwd'])
    assert.equal((await handleCoffee(post({ url, tests: ['desktop'] }), env, m.deps)).status, 400);
  const req = new Request(post(), {
    headers: { Origin: 'https://other.example', 'Content-Type': 'application/json' },
  });
  assert.equal((await handleCoffee(req, env, m.deps)).status, 403);
  assert.equal(m.calls.length, 0);
});

test('the rate limiter stops a scan before Google is called', async () => {
  const m = deps(() => assert.fail('PSI must not be called'));
  const limited = { ...env, COFFEE_LIMITER: { limit: async () => ({ success: false }) } };
  const r = await handleCoffee(post(), limited, m.deps);
  assert.equal(r.status, 429);
  assert.equal((await r.json()).error, 'rate_limited');
});
