import test from 'node:test';
import { openAiReasoner } from './jd-provider.ts';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createProductionBridge } from './dottie-prod-bridge.mjs';
import { botResume, teamSourceControls } from './jd-harness.ts';
import { intakeJd, intakeTeamJd } from './jd-intake.ts';

const origin = 'https://api-test.djamespoer.com';
const token = 'x'.repeat(64);
const sha = (value) => createHash('sha256').update(value).digest('hex');
const endpoint = origin + '/api/thingamajob/prod/v1/resumes';
const request = (text, extra = {}) =>
  new Request(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Internal-Team': 'true',
      'X-Thingamajob-Managed-Application': '1',
      Cookie: 'session=ordinary',
      'Idempotency-Key': crypto.randomUUID(),
    },
    body: JSON.stringify({ method: 'text', text, ...extra }),
  });
const fixture = (n) =>
  'Requirements: ' + 'a'.repeat(n - 14 - ' — élève END'.length) + ' — élève END';

for (const n of [12288, 13600, 24000, 24001, 100000, 100001]) {
  test('public and authenticated connector intake, exact length ' + n, async () => {
    const posting = fixture(n);
    assert.equal(posting.length, n);
    if (n <= 24000) assert.equal((await intakeJd(request(posting))).jobDescription, posting);
    else await assert.rejects(intakeJd(request(posting)), /24,000|100,000/);
    const id = crypto.randomUUID();
    const env = {
      DOTTIE_PROD_ORIGIN: origin,
      DOTTIE_DATA_MODE: 'PROD',
      THINGAMAJOB_DOTTIE_PROD_TOKEN: token,
      TEST_REFERENCE_WORKSPACE: 'fixture',
      JD_CLIENT_LIMIT: { limit: async () => ({ success: true }) },
      DOTTIE_RESUMES: {
        get: async (key) => {
          assert.equal(key, 'dottie-resumes/v1/prod/' + id + '/request.json');
          return new Response(
            JSON.stringify({
              workspaceId: 'fixture',
              dataMode: 'PROD',
              createdAt: Date.now(),
              postingDigest: sha(posting),
            }),
          );
        },
      },
    };
    assert.equal((await botResume(request(posting), env)).status, 401);
    let captured;
    const bridge = createProductionBridge(process.cwd(), undefined, {
      loadSecrets: async () => ({ accessId: 'fake', accessSecret: 'fake', resumeToken: token }),
      transport: async (url, init) => {
        if (url.endsWith('/application')) {
          assert.equal(JSON.parse(init.body).postingDigest, sha(posting));
          return Response.json({ evaluationId: id });
        }
        const req = new Request(url, init);
        captured = (async () => {
          const exact = await intakeTeamJd(req.clone());
          assert.equal(exact.jobDescription, posting);
          assert.equal(sha(exact.jobDescription), sha(posting));
          // A matching pre-existing request exercises authenticated normalization
          // and digest comparison, stopping before any inventory or model call.
          const res = await botResume(req, env);
          assert.equal(res.status, 409);
          assert.equal((await res.clone().json()).retryable, true);
          return res;
        })();
        return captured;
      },
    });
    const result = await bridge('thingamajob_prod_generate', {
      requestKey: crypto.randomUUID(),
      fallback: null,
      truthDigest: 'a'.repeat(64),
      posting,
    });
    assert.equal(result.structuredContent.status, 202);
    await new Promise((resolve) => setImmediate(resolve));
    assert.ok(captured);
    await captured;
  });
}
test('team text preserves line breaks, identical lines, Unicode and trailing content', async () => {
  const input = 'Role title\r\n' + fixture(24001) + '\nSame\nSame\n\nRelated jobs\n末尾  ';
  const parsed = await intakeTeamJd(request(input));
  assert.equal(parsed.jobDescription, input);
  assert.equal(parsed.removedLines, 0);
  assert.equal(
    parsed.canonicalText,
    (await intakeTeamJd(request(input.replaceAll('\r', '')))).canonicalText,
  );
  await assert.rejects(intakeJd(request(input, { internal: true })), /Invalid job input/);
});
test('wire byte cap fails before reservation and on the server', async () => {
  const text = '界'.repeat(370000);
  const bridge = createProductionBridge(process.cwd(), undefined, {
    loadSecrets: async () => assert.fail('no reservation'),
  });
  await assert.rejects(
    bridge('thingamajob_prod_generate', {
      requestKey: crypto.randomUUID(),
      posting: text,
      truthDigest: 'b'.repeat(64),
      fallback: null,
    }),
    /Invalid production/,
  );
  await assert.rejects(intakeTeamJd(request(text)), (e) => e.status === 413);
});

for (const length of [12288, 13600, 24000, 24001]) {
  test('offline provider envelope retains final source text at ' + length, async () => {
    const posting = fixture(length);
    const { jobDescription } = await intakeTeamJd(request(posting));
    let received;
    const transport = async (_, init) => {
      const body = JSON.parse(init.body);
      received = JSON.parse(body.input)
        .jobDescription.sourceLines.map((line) => line.text)
        .join('\n');
      return Response.json({
        status: 'incomplete',
        model: body.model,
        incomplete_details: { reason: 'max_output_tokens' },
      });
    };
    const evaluator = openAiReasoner('fixture', 'gpt-6-luna', transport, true);
    await assert.rejects(
      evaluator.evaluate(jobDescription, [
        { truthId: 'fixture', statement: 'Example fact', state: 'accepted', qualifications: [] },
      ]),
      (error) => error.code === 'provider_incomplete',
    );
    assert.equal(received, posting);
    assert.equal(sha(received), sha(posting));
  });
}

test('Hunt and Prep require their own service identity and retain the bounded envelope', async () => {
  const hunt = 'a'.repeat(64),
    prep = 'b'.repeat(64);
  const env = {
    DOTTIE_DATA_MODE: 'PROD',
    DOTTIE_PROD_ORIGIN: origin,
    THINGAMAJOB_HUNT_SHA256: sha(hunt),
    THINGAMAJOB_GROK_SHA256: sha(prep),
  };
  const run = (text, credential) =>
    botResume(
      new Request(endpoint + '/grok/reports', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + credential,
          'Content-Type': 'application/json',
          'Idempotency-Key': crypto.randomUUID(),
          'X-Internal-Team': 'true',
        },
        body: JSON.stringify({ text }),
      }),
      env,
    );
  assert.equal((await run(fixture(24001), 'c'.repeat(64))).status, 401);
  for (const caller of [hunt, prep]) {
    // Deliberately absent storage bindings stop processing after input validation.
    assert.equal((await run(fixture(100001), caller)).status, 503);
    assert.equal((await run('界'.repeat(141000), caller)).status, 400);
  }
});
test('public raw ceiling still applies even when the normalized text is short', async () => {
  const text = fixture(100);
  assert.equal((await intakeJd(request(text.padEnd(100000)))).jobDescription, text);
  await assert.rejects(intakeJd(request(text.padEnd(100001))), /100,000/);
});

test('canonical replay identity cannot delegate coverage or recovery to different raw text', async () => {
  const lines = Array.from({ length: 62 }, (_, i) => 'Example requirement number ' + i);
  const clean = lines.join('\n');
  const pin = sha('synthetic snapshot');
  const canonical = sha(clean);
  const controls = (source) => ({
    DOTTIE_REQUIRED_LINES: pin + ':' + sha(source) + ':1-61',
    DOTTIE_LOOKUP_RECOVERY: pin + ':' + sha(source),
  });
  const off = { requiredLines: [], recovery: false };
  const on = { requiredLines: Array.from({ length: 61 }, (_, i) => i + 1), recovery: true };
  assert.deepEqual(await teamSourceControls(controls(clean), pin, canonical, clean), on);
  for (const source of [
    'Log in\n' + clean,
    lines[0] + '\n' + clean,
    clean + '\nRelated jobs\nChanged ending',
  ]) {
    const parsed = await intakeTeamJd(request(source));
    assert.equal(sha(parsed.canonicalText), canonical);
    assert.equal(parsed.jobDescription, source);
    assert.deepEqual(await teamSourceControls({}, pin, canonical, source), off);
    assert.deepEqual(
      await teamSourceControls(
        { DOTTIE_LOOKUP_RECOVERY: controls(clean).DOTTIE_LOOKUP_RECOVERY },
        pin,
        canonical,
        source,
      ),
      off,
    );
    await assert.rejects(
      teamSourceControls(controls(clean), pin, canonical, source),
      (e) => e.code === 'coverage_config',
    );
    assert.deepEqual(await teamSourceControls(controls(source), pin, canonical, source), on);
    assert.deepEqual(await teamSourceControls(controls(source), pin, undefined, source), off);
    assert.deepEqual(
      await teamSourceControls(controls(source), sha('other'), canonical, source),
      off,
    );
  }
});
