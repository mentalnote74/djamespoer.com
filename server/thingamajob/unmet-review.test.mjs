// SCRUM-282: owner-only review of unmet requirements from public evaluations.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evidenceFixture, signedEvidenceRequest } from './evidence-fixtures.mjs';
import { expirePublicEvaluations } from './public-evaluation.ts';

const runA = '00000000-0000-4000-8000-00000000000a';
const runB = '00000000-0000-4000-8000-00000000000b';
const review = '/api/thingamajob/test/unmet-review';

/** A stored public result shaped like the harness writes it (fictional content). */
function storedResult(title, requirements) {
  return {
    evaluatedAt: '2026-12-06T12:00:00.000Z',
    policyVersion: 'canonical-jd-v11',
    jobTitle: title,
    company: 'Fictional Co',
    requirements: requirements.map(([id, requirement, outcome, kind = 'professional_qualification']) => ({
      id,
      requirement,
      jdQuote: requirement,
      importance: 'required',
      currentEvidenceRequired: false,
      outcome,
      kind,
      basis: outcome === 'MET' ? 'supported' : 'related_evidence_only',
      materialGaps: outcome === 'MET' ? [] : ['fictional gap'],
      reasoning: 'Fictional reasoning for ' + id,
      evidence: [{ truthId: 't-1', quote: 'Fictional quote', relation: 'context', statement: 'Fictional truth' }],
      question: null,
      publicWhy: null,
    })),
  };
}

function fixture() {
  const f = evidenceFixture();
  for (const file of ['public-evaluation.sql', 'jd-harness-diagnostics.sql', 'unmet-review.sql'])
    f.db.exec(readFileSync(new URL(file, import.meta.url), 'utf8'));
  f.bucket.delete = async (keys) => {
    for (const key of keys) f.objects.delete(key);
  };
  const env = { ...f.env, TEST_REFERENCE_WORKSPACE: 'workspace-one', PUBLIC_EVALUATIONS: f.bucket };
  const now = Math.floor(Date.now() / 1000);
  const attempt = (id, created, internal, result) => {
    f.db
      .prepare(
        `INSERT INTO thingamajob_public_attempts
         (attempt_id,session_id,input_method,status,stage,policy_version,metadata_json,created_at,updated_at,expires_at)
         VALUES(?,'',?,'complete','complete','canonical-jd-v11',?,?,?,?)`,
      )
      .run(id, 'text', JSON.stringify({ internal }), created, created, now + 86400);
    f.objects.set(
      'public-evaluations/v1/' + id + '/result.json',
      new TextEncoder().encode(JSON.stringify(result)),
    );
  };
  // Run A (visitor): one MET, two unmet qualifications, one unmet non-qualification.
  attempt(
    runA,
    now - 60,
    0,
    storedResult('Senior UX Engineer', [
      ['r1', 'Angular experience', 'MET'],
      ['r2', 'Kubernetes operations', 'NOT MET'],
      ['r3', 'Figma prototyping', 'UNKNOWN'],
      ['r4', 'Relocate to Denver', 'NOT MET', 'situational'],
    ]),
  );
  // Run B (INTERNAL QA): the same Kubernetes requirement, worded with different case and spacing.
  attempt(runB, now - 30, 1, storedResult('Front-End Architect', [['k9', 'kubernetes   Operations', 'NOT MET']]));
  const get = async (subject = 'one') =>
    f.worker.fetch(await signedEvidenceRequest(review, subject), env);
  const label = async (body, subject = 'one') =>
    f.worker.fetch(
      await signedEvidenceRequest(review + '/labels', subject, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
      env,
    );
  return { ...f, env, get, label };
}

test('only the reference workspace owner can load the review', async () => {
  const f = fixture();
  assert.equal((await f.get('one')).status, 200);
  // Another client's owner is a real owner, but not of the record public evaluations judge.
  assert.equal((await f.get('two')).status, 403);
  // No Cloudflare Access identity at all.
  const anonymous = await f.worker.fetch(
    new Request('https://api-test.djamespoer.com' + review),
    f.env,
  );
  assert.equal(anonymous.status, 403);
  assert.equal((await f.label({ attemptId: runA, requirementId: 'r2', label: 'missing_fact' }, 'two')).status, 403);
});

test('a known run shows exactly its non-MET qualification rows', async () => {
  const f = fixture();
  const body = await (await f.get()).json();
  const a = body.evaluations.find((e) => e.attemptId === runA);
  assert.equal(a.jobTitle, 'Senior UX Engineer');
  assert.equal(a.company, 'Fictional Co');
  assert.equal(a.met, 1);
  assert.equal(a.internal, false);
  assert.deepEqual(
    a.unmet.map((r) => r.requirementId),
    ['r2', 'r3'],
  );
  assert.equal(a.unmet[0].basis, 'related_evidence_only');
  assert.equal(a.unmet[0].reasoning, 'Fictional reasoning for r2');
  assert.deepEqual(a.unmet[0].relatedTruths, [
    { truthId: 't-1', statement: 'Fictional truth', relation: 'context' },
  ]);
  // Newest first.
  assert.deepEqual(
    body.evaluations.map((e) => e.attemptId),
    [runB, runA],
  );
});

test('repeated requirements group across runs, and INTERNAL runs are tagged, not counted as visitors', async () => {
  const f = fixture();
  const body = await (await f.get()).json();
  assert.equal(body.evaluations.find((e) => e.attemptId === runB).internal, true);
  const kubernetes = body.groups[0];
  assert.equal(kubernetes.count, 2);
  assert.equal(kubernetes.visitorCount, 1);
  assert.deepEqual(
    kubernetes.attempts.map((x) => x.requirementId).sort(),
    ['k9', 'r2'],
  );
  assert.equal(body.groups.find((g) => g.requirement === 'Figma prototyping').count, 1);
});

test('labels persist, can change or clear, reject bad input, and expire with their attempt', async () => {
  const f = fixture();
  assert.equal((await f.label({ attemptId: runA, requirementId: 'r2', label: 'missing_fact' })).status, 200);
  assert.equal((await f.label({ attemptId: runA, requirementId: 'r3', label: 'bad_inference' })).status, 200);
  let a = (await (await f.get()).json()).evaluations.find((e) => e.attemptId === runA);
  assert.deepEqual(
    a.unmet.map((r) => r.label),
    ['missing_fact', 'bad_inference'],
  );
  assert.equal((await f.label({ attemptId: runA, requirementId: 'r2', label: 'bad_inference' })).status, 200);
  assert.equal((await f.label({ attemptId: runA, requirementId: 'r3', label: null })).status, 200);
  a = (await (await f.get()).json()).evaluations.find((e) => e.attemptId === runA);
  assert.deepEqual(
    a.unmet.map((r) => r.label),
    ['bad_inference', null],
  );
  for (const bad of [
    { attemptId: runA, requirementId: 'r2', label: 'write_to_truth' },
    { attemptId: 'not-a-uuid', requirementId: 'r2', label: 'missing_fact' },
    { attemptId: '00000000-0000-4000-8000-0000000000ff', requirementId: 'r2', label: 'missing_fact' },
  ])
    assert.equal((await f.label(bad)).status, 400);

  // Expiry removes the attempt, its stored result and its labels together.
  f.db.prepare('UPDATE thingamajob_public_attempts SET expires_at=0 WHERE attempt_id=?').run(runA);
  await expirePublicEvaluations(f.env);
  assert.equal(
    f.db.prepare('SELECT count(*) n FROM thingamajob_unmet_labels WHERE attempt_id=?').get(runA).n,
    0,
  );
  assert.equal(f.objects.has('public-evaluations/v1/' + runA + '/result.json'), false);
});

test('labels never write to the Library of Truth', async () => {
  const f = fixture();
  const tables = () =>
    f.db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
      .all()
      .map((t) => [t.name, f.db.prepare(`SELECT count(*) n FROM "${t.name}"`).get().n]);
  const before = tables();
  await f.label({ attemptId: runA, requirementId: 'r2', label: 'missing_fact' });
  const changed = tables().filter(([name, n], i) => before[i][1] !== n).map(([name]) => name);
  assert.deepEqual(changed, ['thingamajob_unmet_labels']);
});

test('the review is not reachable from public djamespoer.com routes', async () => {
  const f = fixture();
  for (const url of [
    'https://djamespoer.com' + review,
    'https://djamespoer.com/test/thingamajob/unmet-review',
  ]) {
    const response = await f.worker.fetch(new Request(url), { ...f.env, JD_HARNESS_ENABLED: 'true' });
    assert.notEqual(response.status, 200, url);
  }
});
