import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evidenceFixture } from './evidence-fixtures.mjs';
import { jdHarness } from './jd-harness.ts';
import {
  expirePublicEvaluations,
  beginAttempt,
  publicEvent,
  retainPublicContent,
} from './public-evaluation.ts';
import { openAiReasoner } from './jd-provider.ts';
const root = 'https://djamespoer.com/test/thingamajob';
const id = '00000000-0000-4000-8000-000000000001';
const session = '00000000-0000-4000-8000-000000000002';
function fixture() {
  const f = evidenceFixture();
  for (const file of ['public-evaluation.sql', 'jd-harness-diagnostics.sql', 'unmet-review.sql', 'public-shares.sql'])
    f.db.exec(readFileSync(new URL(file, import.meta.url), 'utf8'));
  f.bucket.delete = async (keys) => {
    for (const key of keys) f.objects.delete(key);
  };
  const env = {
    ...f.env,
    JD_HARNESS_ENABLED: 'true',
    TEST_REFERENCE_WORKSPACE: 'workspace-one',
    JD_HARNESS_LIMIT: { limit: async () => ({ success: true }) },
    JD_CLIENT_LIMIT: { limit: async () => ({ success: true }) },
    JD_TELEMETRY_LIMIT: { limit: async () => ({ success: true }) },
    // SCRUM-274: the harness gets only its own bucket, never the private originals.
    PUBLIC_EVALUATIONS: f.bucket,
    PRIVATE_ORIGINALS: undefined,
  };
  return { ...f, env };
}
function request(path, body, extra = {}) {
  return new Request(root + path, {
    method: 'POST',
    headers: {
      Origin: 'https://djamespoer.com',
      'Content-Type': 'application/json',
      'Idempotency-Key': id,
      'X-TAMJ-Session': session,
      'X-TAMJ-Method': 'text',
      ...extra,
    },
    body: JSON.stringify(body),
  });
}
test('normalization failure is a private retained attempt; retry keys do not initiate duplicate work', async (t) => {
  t.mock.method(console, 'error', () => {});
  const f = fixture();
  try {
    const reasoner = {
      evaluate() {
        throw Error('Must not call provider');
      },
    };
    const response = await jdHarness(
      request('/jd-input', { method: 'text', text: 'too short' }),
      f.env,
      reasoner,
    );
    assert.equal(response.status, 400);
    const row = f.db.prepare('SELECT * FROM thingamajob_public_attempts').get();
    assert.equal(row.status, 'failed');
    assert.equal(row.code, 'intake_failed');
    assert(f.objects.has('public-evaluations/v1/' + id + '/submitted.json'));
    assert.equal(
      (
        await jdHarness(
          request('/evaluate', {
            jobDescription: 'Valid fictional job description for verification.',
          }),
          f.env,
          reasoner,
        )
      ).status,
      409,
    );
    assert.equal(f.db.prepare('SELECT count(*) n FROM thingamajob_public_attempts').get().n, 1);
  } finally {
    f.db.close();
  }
});
test('event endpoint accepts only finite content-free contexts and requires matching session/attempt', async () => {
  const f = fixture();
  try {
    await beginAttempt(f.env, { id, session, method: 'text' });
    for (let i = 0; i < 2; i++)
      assert.equal(
        (
          await jdHarness(
            request('/events', { event: 'external_profile_click', context: 'linkedin' }),
            f.env,
          )
        ).status,
        200,
      );
    assert.equal(f.db.prepare('SELECT count(*) n FROM thingamajob_public_events').get().n, 1);
    assert.equal(
      (
        await jdHarness(
          request('/events', {
            event: 'evaluation_result_viewed',
            context: 'private@example.invalid',
          }),
          f.env,
        )
      ).status,
      400,
    );
    assert.equal(
      (
        await jdHarness(
          request('/events', { event: 'evaluation_result_viewed', context: 'text', jd: 'private' }),
          f.env,
        )
      ).status,
      400,
    );
    await jdHarness(
      request(
        '/events',
        { event: 'resume_download', context: 'public-current' },
        { 'X-TAMJ-Session': crypto.randomUUID() },
      ),
      f.env,
    );
    assert.equal(f.db.prepare('SELECT count(*) n FROM thingamajob_public_events').get().n, 1);
    const crossSite = request(
      '/events',
      { event: 'resume_download', context: 'public-current' },
      { Origin: 'https://other.invalid' },
    );
    assert.equal((await jdHarness(crossSite, f.env)).status, 403);
  } finally {
    f.db.close();
  }
});
// SCRUM-281: each brief event stores one finite value; anything else is rejected.
test('brief events accept only their allowlisted values', async () => {
  const f = fixture();
  try {
    await beginAttempt(f.env, { id, session, method: 'text' });
    const accepted = [
      ['brief_contact', 'widget'],
      ['brief_share', 'clipboard'],
      ['brief_open', 'expired'],
      ['thingamajob_sample_open', 'sample'],
      ['resume_download', 'sample'],
    ];
    for (const [event, context] of accepted)
      assert.equal((await jdHarness(request('/events', { event, context }), f.env)).status, 200);
    assert.equal(f.db.prepare('SELECT count(*) n FROM thingamajob_public_events').get().n, 5);
    for (const [event, context] of [
      ['brief_contact', 'email'],
      ['brief_share', 'https://djamespoer.com/brief/private'],
      ['brief_open', 'deleted'],
    ])
      assert.equal((await jdHarness(request('/events', { event, context }), f.env)).status, 400);
  } finally {
    f.db.close();
  }
});
test('share creation is gated, checks ownership and stores expiring hashes of independent random tokens', async () => {
  const f = fixture();
  try {
    const identity = { id, session, method: 'text' };
    assert.equal((await jdHarness(request('/share', {}), f.env)).status, 404);
    await beginAttempt(f.env, identity);
    assert.equal((await jdHarness(request('/share', {}), f.env)).status, 404);
    f.db.prepare("UPDATE thingamajob_public_attempts SET status='complete'").run();
    assert.equal((await jdHarness(request('/share', {}, { 'X-TAMJ-Session': crypto.randomUUID() }), f.env)).status, 404);
    assert.equal((await jdHarness(request('/share', {}, { 'Sec-Fetch-Site': 'cross-site' }), f.env)).status, 403);
    const limited = {
      ...f.env,
      JD_CLIENT_LIMIT: { async limit({ key }) {
        assert.equal(key, 'fixture-ip');
        return { success: false };
      } },
    };
    assert.equal((await jdHarness(request('/share', {}, { 'CF-Connecting-IP': 'fixture-ip' }), limited)).status, 429);
    assert.equal(f.db.prepare('SELECT COUNT(*) n FROM thingamajob_public_shares').get().n, 0);
    assert.equal(f.objects.size, 0);
    const tokens = [];
    for (let i = 0; i < 2; i++) {
      const response = await jdHarness(request('/share', {}), f.env);
      assert.equal(response.status, 200);
      const { url } = await response.json();
      assert.match(url, /^https:\/\/djamespoer\.com\/thingamajob\/brief\/[\w-]{22}$/);
      tokens.push(url.split('/').at(-1));
    }
    assert.notEqual(tokens[0], tokens[1]);
    const attempt = f.db.prepare('SELECT expires_at FROM thingamajob_public_attempts').get();
    const shares = f.db.prepare('SELECT * FROM thingamajob_public_shares').all();
    assert.equal(shares.length, 2);
    for (const token of tokens) {
      assert.equal(Buffer.from(token, 'base64url').length, 16);
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
      const hash = Buffer.from(digest).toString('hex');
      assert(shares.some((row) => row.token_hash === hash &&
        row.attempt_id === id && row.expires_at === attempt.expires_at));
      assert(!JSON.stringify(shares).includes(token));
    }
    f.db.prepare('UPDATE thingamajob_public_attempts SET expires_at=unixepoch()-1').run();
    assert.equal((await jdHarness(request('/share', {}), f.env)).status, 404);
    assert.equal(f.db.prepare('SELECT COUNT(*) n FROM thingamajob_public_shares').get().n, 2);
  } finally {
    f.db.close();
  }
});

test('public share GET returns only the card and allows cached PDF access without a session', async (t) => {
  t.mock.method(console, 'info', () => {});
  const f = fixture();
  try {
    await beginAttempt(f.env, { id, session, method: 'text' });
    f.db.prepare("UPDATE thingamajob_public_attempts SET status='complete'").run();
    const createdAt = '2026-12-06T12:00:00.000Z';
    await retainPublicContent(f.env, id, 'result', {
      evaluatedAt: createdAt,
      jobDescription: 'Engineering Lead at Fixture Company. Private posting text.',
      requirements: [{
        requirement: 'Build accessible applications',
        importance: 'required',
        outcome: 'MET',
        kind: 'professional_qualification',
        publicWhy: 'James built accessible apps at EXL.',
        evidence: [{
          truthId: 'private-truth-id',
          quote: 'Private evidence quote',
          statement: 'Private canonical statement about EXL.',
          relation: 'meets',
        }],
      }],
    });
    await retainPublicContent(f.env, id, 'unvalidated', {
      jobTitle: 'Engineering Lead',
      company: 'Fixture Company',
    });
    await f.bucket.put('public-evaluations/v1/' + id + '/resume-v2.json',
      new TextEncoder().encode(JSON.stringify({
        headline: 'Engineering Lead', summary: 'Fictional summary', skills: [],
        roles: [],
      })));
    const created = await jdHarness(request('/share', {}), f.env);
    const { url } = await created.json();
    const token = url.split('/').at(-1);
    const get = (suffix) => new Request(root + '/brief/' + suffix, {
      headers: { 'CF-Connecting-IP': 'recipient-ip' },
    });
    const qaRoot = root.replace('https://djamespoer.com', 'https://api-test.djamespoer.com');
    const publicRequest = request('/share', {});
    const headers = new Headers(publicRequest.headers);
    headers.set('Origin', new URL(qaRoot).origin);
    const qaRequest = new Request(qaRoot + '/share', { method: 'POST', headers, body: '{}' });
    const qaCreated = await jdHarness(qaRequest, f.env, undefined, true);
    assert.equal(qaCreated.status, 200);
    const { url: qaUrl } = await qaCreated.json();
    assert.ok(qaUrl.startsWith(qaRoot + '/brief/'));
    assert.equal((await jdHarness(get(qaUrl.split('/').at(-1)), f.env)).status, 404);
    assert.equal((await jdHarness(new Request(qaRoot + '/brief/' + token), f.env, undefined, true)).status, 404);
    const qaRead = await jdHarness(new Request(qaUrl), f.env, undefined, true);
    assert.equal(qaRead.status, 200);
    const unknown = await jdHarness(get('a'.repeat(22)), f.env);
    assert.equal(unknown.status, 404);
    const response = await jdHarness(get(token), f.env);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    assert.equal(response.headers.get('X-Robots-Tag'), 'noindex, nofollow');
    assert.equal(response.headers.get('Referrer-Policy'), 'no-referrer');
    const brief = await response.json();
    assert.deepEqual(Object.keys(brief).sort(),
      ['card', 'company', 'createdAt', 'expiresAt', 'jobTitle', 'resumeAvailable']);
    assert.equal(brief.createdAt, createdAt);
    assert.equal(brief.jobTitle, 'Engineering Lead');
    assert.equal(brief.company, 'Fixture Company');
    assert.equal(brief.resumeAvailable, true);
    assert.equal(brief.card.strengths[0].evidence[0].href, '/case-studies/exl');
    assert.doesNotMatch(JSON.stringify(brief), /Private posting|private-truth-id|Private canonical|Private evidence|token_hash/);
    const denied = { ...f.env, JD_TELEMETRY_LIMIT: { async limit({ key }) {
      assert.equal(key, 'recipient-ip');
      return { success: false };
    } } };
    assert.equal((await jdHarness(get(token), denied)).status, 429);
    assert.equal((await jdHarness(get(token + '/resume'), {
      ...f.env, JD_CLIENT_LIMIT: { limit: async () => ({ success: false }) },
    })).status, 429);
    const pdf = await jdHarness(get(token + '/resume'), f.env);
    assert.equal(pdf.status, 200);
    assert.equal(pdf.headers.get('Content-Type'), 'application/pdf');
    const bytes = await pdf.arrayBuffer();
    assert.match(new TextDecoder().decode(bytes.slice(0, 8)), /^%PDF-/);
    const redownload = await jdHarness(get(token + '/resume'), f.env);
    assert.equal(redownload.headers.get('X-Thingamajob-Resume-Id'), pdf.headers.get('X-Thingamajob-Resume-Id'));
    assert.deepEqual(await redownload.arrayBuffer(), bytes);
    f.db.prepare('UPDATE thingamajob_public_attempts SET expires_at=unixepoch()-1').run();
    const expired = await jdHarness(get(token), f.env);
    assert.equal(expired.status, 404);
    assert.equal(await expired.text(), await unknown.text());
    assert.equal((await jdHarness(get(token + '/resume'), f.env)).status, 404);
    assert.equal(await expirePublicEvaluations(f.env), 1);
    assert.equal(f.db.prepare('SELECT COUNT(*) n FROM thingamajob_public_shares').get().n, 0);
  } finally {
    f.db.close();
  }
});

test('90-day deletion is retry-safe and leaves career/history/legacy records untouched', async (t) => {
  t.mock.method(console, 'info', () => {});
  const f = fixture();
  try {
    await beginAttempt(f.env, { id, session, method: 'text' });
    await retainPublicContent(f.env, id, 'input', { jobDescription: 'Private fixture' });
    await publicEvent(f.env, { id, session, method: 'text' }, 'evaluation_submitted', 'text');
    const live = crypto.randomUUID();
    await beginAttempt(f.env, { id: live, session, method: 'url' });
    f.objects.set('workspaces/workspace-one/evaluations/legacy.json', new Uint8Array([1]));
    f.db
      .prepare('UPDATE thingamajob_public_attempts SET expires_at=unixepoch()-1 WHERE attempt_id=?')
      .run(id);
    const remove = f.bucket.delete;
    f.bucket.delete = async () => {
      throw Error('Fixture storage outage');
    };
    await assert.rejects(expirePublicEvaluations(f.env), /storage outage/);
    assert.equal(f.db.prepare('SELECT count(*) n FROM thingamajob_public_attempts').get().n, 2);
    f.bucket.delete = remove;
    assert.equal(await expirePublicEvaluations(f.env), 1);
    assert.equal(await expirePublicEvaluations(f.env), 0);
    assert.equal(f.db.prepare('SELECT count(*) n FROM thingamajob_public_attempts').get().n, 1);
    assert.equal(f.db.prepare('SELECT count(*) n FROM thingamajob_public_events').get().n, 0);
    assert(f.objects.has('workspaces/workspace-one/evaluations/legacy.json'));
    assert.equal(f.db.prepare('SELECT count(*) n FROM thingamajob_workspaces').get().n, 2);
  } finally {
    f.db.close();
  }
});
test('paid provider output and usage reach private audit before malformed output parsing fails', async () => {
  const captured = [];
  const reasoner = openAiReasoner('fake-key', 'fixture-model', async () =>
    Response.json(
      {
        id: 'resp_fixture',
        status: 'completed',
        model: 'fixture-model',
        usage: {
          input_tokens: 300,
          output_tokens: 25,
          total_tokens: 325,
          input_tokens_details: { cached_tokens: 100 },
          output_tokens_details: { reasoning_tokens: 8 },
        },
        output: [{ type: 'message', content: [{ type: 'output_text', text: 'invalid json' }] }],
      },
      { headers: { 'x-request-id': 'req_fixture' } },
    ),
  );
  await assert.rejects(
    reasoner.evaluate(
      'Fictional JD',
      [{ truthId: 't', statement: 'Fictional truth', state: 'accepted', qualifications: [] }],
      undefined,
      async (metadata, raw) => captured.push({ metadata, raw }),
    ),
    (error) => error.code === 'provider_output' && error.details.inputTokens === 300,
  );
  assert.equal(captured.length, 1);
  assert.equal(captured[0].metadata.cachedInputTokens, 100);
  assert.equal(captured[0].raw.output[0].content[0].text, 'invalid json');
});
test('SCRUM-271: a forged Origin is limited per visitor IP before any D1 or R2 write', async () => {
  const f = fixture();
  try {
    const keys = [];
    const env = {
      ...f.env,
      JD_CLIENT_LIMIT: {
        limit: async ({ key }) => (keys.push(key), { success: false }),
      },
    };
    const response = await jdHarness(
      request('/evaluate', { jobDescription: 'Fictional job description.' }, {
        'CF-Connecting-IP': '203.0.113.7',
      }),
      env,
    );
    assert.equal(response.status, 429);
    assert.deepEqual(keys, ['203.0.113.7']);
    assert.equal(f.db.prepare('SELECT count(*) n FROM thingamajob_public_attempts').get().n, 0);
    assert.equal(f.objects.size, 0);
    const { JD_CLIENT_LIMIT, ...unbound } = f.env;
    assert.equal((await jdHarness(request('/jd-input', {}), unbound)).status, 503);
    assert.equal(f.db.prepare('SELECT count(*) n FROM thingamajob_public_attempts').get().n, 0);
  } finally {
    f.db.close();
  }
});
