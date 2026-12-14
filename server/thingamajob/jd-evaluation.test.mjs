import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evidenceFixture, signedEvidenceRequest, uploadForm } from './evidence-fixtures.mjs';
import { validateEvaluation, EvaluationUnavailable } from './jd-contract.ts';
import { openAiReasoner } from './jd-provider.ts';
import { canonicalInventoryDigest, evaluationContext } from './jd-policy.ts';
import { evaluationCard, evaluationSummary } from './jd-summary.ts';
const endpoint = '/api/thingamajob/test/evaluations';
const description =
  'Required: Angular application development. Preferred: current PHP proficiency. Required: Rust expertise. Official product Angular 10 experience.';
function requirement(
  id,
  quote,
  outcome,
  evidence = [],
  reasoning = 'Direct canonical testimony.',
  current = false,
) {
  return {
    id,
    requirement: quote,
    jdQuote: quote,
    importance: id === 'r2' ? 'preferred' : 'required',
    currentEvidenceRequired: current,
    outcome,
    kind: 'professional_qualification',
    basis:
      outcome === 'MET'
        ? 'supported'
        : outcome === 'UNKNOWN'
          ? 'insufficient_evidence'
          : evidence.some((e) => e.relation === 'contradicts')
            ? 'explicit_incompatibility'
            : 'absent_from_complete_record',
    reasoning,
    materialGaps: [],
    evidence,
    question: outcome === 'UNKNOWN' ? 'Can you supply relevant evidence?' : null,
  };
}
async function fixture(reason) {
  let calls = 0;
  const ids = [];
  const reasoner = {
    async evaluate(jd, truths, context, audit) {
      calls++;
      await audit?.(
        { model: 'fixture-model', requestId: 'req_fixture', inputTokens: 200, outputTokens: 40 },
        { output: 'Private fake response' },
      );
      // The public harness appends owner positioning statements; fixtures assert canonical rows only.
      return reason(
        jd,
        truths.filter((t) => !t.truthId.startsWith('owner-')),
        ids,
        f,
      );
    },
  };
  const f = evidenceFixture(reasoner);
  for (const name of [
    'assertions.sql',
    'claim-lifecycle.sql',
    'unknowns.sql',
    'extraction-staging.sql',
    'baseline.sql',
    'title-presentations.sql',
    'source-contexts.sql',
    'canonical-truth.sql',
    'jd-evaluation.sql',
    'jd-diagnostics.sql',
    'jd-harness-diagnostics.sql',
    'public-evaluation.sql',
    'unmet-review.sql',
  ])
    f.db.exec(readFileSync(new URL(name, import.meta.url), 'utf8'));
  const root = '/api/thingamajob/workspaces/workspace-one';
  const post = async (path, body, key = 'request', subject = 'one') =>
    f.worker.fetch(
      await signedEvidenceRequest(path, subject, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
        body: JSON.stringify(body),
      }),
      f.env,
    );
  const uploaded = await f.worker.fetch(
    await signedEvidenceRequest(root + '/evidence', 'one', {
      method: 'POST',
      headers: { 'Idempotency-Key': 'source' },
      body: uploadForm(),
    }),
    f.env,
  );
  const source = (await uploaded.json()).sourceId;
  const facts = [
    'The candidate builds Angular applications.',
    'A historical resume listed PHP; current proficiency is not established.',
    'The official product remained on Angular 7.',
    'PRIVATE hidden candidate fact.',
    'Duplicate Angular support.',
    'Historical-only duration summary.',
    'Rejected Rust claim.',
  ];
  for (const statement of facts) {
    const p = await post(
      root + '/assertions',
      {
        statement,
        proposerAttribution: 'Fictional archive',
        evidence: [{ sourceId: source, locator: 'fictional:p1' }],
      },
      'p' + ids.length,
    );
    assert.equal(p.status, 200);
    ids.push((await p.json()).proposalId);
  }
  const doc = {
    claims: ids.map((p, i) => ({
      id: 'c' + i,
      uncertainties: i === 1 ? ['Historical listing only.'] : [],
    })),
  };
  f.db
    .prepare(
      "INSERT INTO thingamajob_extraction_runs VALUES('workspace-one','run','fp',?,'actor-one','staged',unixepoch())",
    )
    .run(JSON.stringify(doc));
  for (let i = 0; i < ids.length; i++) {
    f.db
      .prepare("INSERT INTO thingamajob_extraction_candidates VALUES('workspace-one','run',?,?)")
      .run('c' + i, ids[i]);
    f.db
      .prepare(
        "INSERT INTO thingamajob_baseline_evaluations VALUES('workspace-one','run',?,?,'baseline','[]','policy','digest','authorized_test_policy',unixepoch())",
      )
      .run('c' + i, ids[i]);
  }
  for (const [i, usage, target] of [
    [3, 'private_only', null],
    [4, 'duplicate', ids[0]],
    [5, 'historical_only', null],
  ])
    f.db
      .prepare(
        "INSERT INTO thingamajob_truth_usage VALUES('workspace-one',?,1,?,NULL,?,'Fictional usage','Fictional owner authorization',unixepoch())",
      )
      .run(ids[i], usage, target);
  await post(
    root + '/assertions/' + ids[6] + '/review',
    { expectedVersion: 1, decision: 'rejected' },
    'reject',
  );
  return {
    ...f,
    ids,
    facts,
    post,
    get calls() {
      return calls;
    },
  };
}
function valid(jd, truths, ids) {
  assert.equal(truths.length, 3);
  assert(!JSON.stringify(truths).includes('PRIVATE'));
  assert(!truths.some((t) => [ids[4], ids[5], ids[6]].includes(t.truthId)));
  return {
    requirements: [
      requirement('r1', 'Angular application development', 'MET', [
        { truthId: ids[0], quote: 'builds Angular applications', relation: 'meets' },
      ]),
      requirement(
        'r2',
        'current PHP proficiency',
        'MET',
        [{ truthId: ids[1], quote: 'historical resume listed PHP', relation: 'meets' }],
        'Historical PHP evidence only.',
        true,
      ),
      requirement('r3', 'Rust expertise', 'NOT MET', [], 'No evidence for Rust.'),
      requirement(
        'r4',
        'Official product Angular 10 experience',
        'NOT MET',
        [
          {
            truthId: ids[2],
            quote: 'official product remained on Angular 7',
            relation: 'contradicts',
          },
        ],
        'Official product was on 7, not 10.',
      ),
    ],
  };
}
test('real owner-scoped evaluation uses only canonical truth, preserves qualifications and conservative states, retains/idempotently reads result', async () => {
  const f = await fixture(valid);
  try {
    const before = f.db.prepare('SELECT count(*) n FROM thingamajob_proposals').get().n;
    const r = await f.post(endpoint, { jobDescription: description });
    assert.equal(r.status, 200);
    const result = await r.json();
    assert.deepEqual(
      result.requirements.map((r) => r.outcome),
      ['MET', 'UNKNOWN', 'UNKNOWN', 'NOT MET'],
    );
    assert.equal(result.requirements[1].importance, 'preferred');
    assert.equal(result.requirements[1].evidence[0].qualifications[0], 'Historical listing only.');
    const retry = await f.post(endpoint, { jobDescription: description });
    assert.equal(retry.status, 200);
    assert.equal((await retry.json()).evaluationId, result.evaluationId);
    assert.equal(f.calls, 1);
    assert.equal(
      (await f.post(endpoint, { jobDescription: description + ' changed' })).status,
      409,
    );
    const get = await f.worker.fetch(
      await signedEvidenceRequest(endpoint + '/' + result.evaluationId),
      f.env,
    );
    assert.equal(get.status, 200);
    assert.equal(
      (
        await f.worker.fetch(
          await signedEvidenceRequest(endpoint + '/' + result.evaluationId, 'two'),
          f.env,
        )
      ).status,
      404,
    );
    assert.equal(
      (await f.post(endpoint, { jobDescription: description }, 'other', 'two')).status,
      503,
    );
    assert.equal(f.calls, 1);
    assert.equal(f.db.prepare('SELECT count(*) n FROM thingamajob_proposals').get().n, before);
    f.db
      .prepare(
        "INSERT INTO thingamajob_truth_usage VALUES('workspace-one',?,1,'private_only',NULL,NULL,'New private classification','Owner instruction',unixepoch())",
      )
      .run(f.ids[0]);
    assert.equal(
      (
        await f.worker.fetch(
          await signedEvidenceRequest(endpoint + '/' + result.evaluationId),
          f.env,
        )
      ).status,
      409,
    );
  } finally {
    f.db.close();
  }
});

test('complete professional inventory applies only to the configured owner and exact canonical snapshot', async () => {
  const f = await fixture(valid);
  try {
    const truth = await f.worker.fetch(
      await signedEvidenceRequest('/api/thingamajob/test/truth'),
      f.env,
    );
    const canonical = (await truth.json()).claims;
    f.env.TEST_REFERENCE_WORKSPACE = 'workspace-one';
    f.env.JD_COMPLETE_CORPUS_DIGEST = await canonicalInventoryDigest(canonical);
    assert.equal(
      (await evaluationContext('workspace-two', canonical, f.env)).professionalInventory,
      'unconfirmed',
    );
    assert.equal(
      (await evaluationContext('workspace-one', canonical.slice(1), f.env)).professionalInventory,
      'unconfirmed',
    );
    const before = f.db.prepare('SELECT count(*) n FROM thingamajob_proposals').get().n;
    const response = await f.post(endpoint, { jobDescription: description }, 'complete');
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.evaluationContext.professionalInventory, 'complete');
    assert.deepEqual(
      body.requirements.map((r) => r.outcome),
      ['MET', 'UNKNOWN', 'NOT MET', 'NOT MET'],
    );
    assert.equal(body.requirements[2].basis, 'absent_from_complete_record');
    assert.equal(body.requirements[2].question, null);
    assert(!body.requirements[2].reasoning.includes('UNKNOWN'));
    f.env.JD_COMPLETE_CORPUS_DIGEST = '0'.repeat(64);
    const unconfirmed = await f.post(
      endpoint,
      { jobDescription: description },
      'coverage-mismatch',
    );
    assert.equal(unconfirmed.status, 200);
    const other = await unconfirmed.json();
    assert.equal(other.evaluationContext.professionalInventory, 'unconfirmed');
    assert.equal(other.requirements[2].outcome, 'UNKNOWN');
    assert.equal(f.db.prepare('SELECT count(*) n FROM thingamajob_proposals').get().n, before);
    f.db.exec("UPDATE thingamajob_jd_evaluations SET policy_version='canonical-jd-v2'");
    const historical = await f.worker.fetch(
      await signedEvidenceRequest(endpoint + '/' + body.evaluationId),
      f.env,
    );
    assert.equal(historical.status, 409);
    assert((await historical.json()).error.includes('superseded policy'));
  } finally {
    f.db.close();
  }
});

test('known specialist absence does not erase frontend matches or turn current-state/preferences/conflicts into NO', () => {
  const truths = [
    {
      truthId: 'front',
      statement: 'The candidate builds accessible frontend applications.',
      state: 'source_established',
      qualifications: [],
    },
    {
      truthId: 'old',
      statement: 'A historical source listed a nursing license; current active status is unknown.',
      state: 'source_established',
      qualifications: ['Historical credential only.'],
    },
    {
      truthId: 'yes',
      statement: 'Owner asserts willingness to relocate.',
      state: 'accepted',
      qualifications: [],
    },
    {
      truthId: 'no',
      statement: 'Owner asserts unwillingness to relocate.',
      state: 'accepted',
      qualifications: [],
    },
  ];
  const jd =
    'Required: accessible frontend applications. Required: quantum compiler technology. Required: active nursing license. Preferred: salary flexibility. Required: relocation.';
  const rows = [
    requirement('r1', 'accessible frontend applications', 'MET', [
      { truthId: 'front', quote: truths[0].statement, relation: 'meets' },
    ]),
    { ...requirement('r2', 'quantum compiler technology', 'UNKNOWN'), importance: 'required' },
    {
      ...requirement('r3', 'active nursing license', 'UNKNOWN', [
        { truthId: 'old', quote: truths[1].statement, relation: 'context' },
      ]),
      kind: 'professional_qualification',
    },
    {
      ...requirement('r4', 'salary flexibility', 'NOT MET'),
      kind: 'preference',
      importance: 'preferred',
    },
    {
      ...requirement('r5', 'relocation', 'MET', [
        { truthId: 'yes', quote: truths[2].statement, relation: 'meets' },
        { truthId: 'no', quote: truths[3].statement, relation: 'contradicts' },
      ]),
      kind: 'situational',
      basis: 'conflicting_evidence',
    },
  ];
  const result = validateEvaluation({ requirements: rows }, jd, truths, {
    professionalInventory: 'complete',
    authority: 'Fixture owner approval',
  });
  assert.deepEqual(
    result.requirements.map((r) => r.outcome),
    ['MET', 'NOT MET', 'UNKNOWN', 'UNKNOWN', 'UNKNOWN'],
  );
  assert.equal(result.requirements[1].question, null);
  assert.equal(result.requirements[4].basis, 'conflicting_evidence');
  assert.equal(result.requirements[4].evidence.length, 2);
});

test('related context cannot hide a required professional gap or establish material domain/scale qualifiers', () => {
  const truths = [
    {
      truthId: 'api',
      statement: 'The fictional candidate collaborated on REST integrations.',
      state: 'source_established',
      qualifications: [],
    },
    {
      truthId: 'testing',
      statement: 'The fictional candidate used TestBed for component tests.',
      state: 'source_established',
      qualifications: [],
    },
    {
      truthId: 'lead',
      statement: 'The fictional candidate led frontend technical delivery.',
      state: 'accepted',
      qualifications: [],
    },
    {
      truthId: 'history',
      statement: 'A historical resume listed Node; current proficiency is not established.',
      state: 'source_established',
      qualifications: ['Historical listing only.'],
    },
    {
      truthId: 'explicit',
      statement: 'The fictional license was revoked.',
      state: 'accepted',
      qualifications: [],
    },
  ];
  const jd =
    'API design and development. Building testing infrastructure. Own a user-growth area. Scale initiatives from 1 to 10. Current Node proficiency. Work in Seattle. Ambiguous platform experience. Active license.';
  const context = { professionalInventory: 'complete', authority: 'Fictional owner approval' };
  const cite = (i, relation = 'context') => [
    { truthId: truths[i].truthId, quote: truths[i].statement, relation },
  ];
  const rows = [
    requirement('r1', 'API design and development', 'UNKNOWN', cite(0)),
    {
      ...requirement('r3', 'Building testing infrastructure', 'UNKNOWN', cite(1)),
      materialGaps: ['Building testing infrastructure rather than using a test tool.'],
    },
    {
      ...requirement('r4', 'Own a user-growth area', 'MET', cite(2, 'meets')),
      materialGaps: ['User-growth domain ownership.'],
    },
    {
      ...requirement('r5', 'Scale initiatives from 1 to 10', 'MET', cite(2, 'meets')),
      importance: 'preferred',
      materialGaps: ['Scaling initiatives from 1 to 10.'],
    },
    {
      ...requirement(
        'r6',
        'Current Node proficiency',
        'UNKNOWN',
        cite(3),
        'Historical listing only.',
        true,
      ),
      materialGaps: ['Current proficiency.'],
    },
    { ...requirement('r7', 'Work in Seattle', 'UNKNOWN'), kind: 'situational' },
    {
      ...requirement('r8', 'Ambiguous platform experience', 'UNKNOWN', cite(2)),
      basis: 'ambiguous_requirement',
    },
    {
      ...requirement('r9', 'Active license', 'NOT MET', cite(4, 'contradicts')),
      materialGaps: ['Active license.'],
    },
  ];
  const result = validateEvaluation({ requirements: rows }, jd, truths, context);
  assert.deepEqual(
    result.requirements.map((r) => r.outcome),
    ['NOT MET', 'NOT MET', 'NOT MET', 'NOT MET', 'UNKNOWN', 'UNKNOWN', 'UNKNOWN', 'NOT MET'],
  );
  for (const r of result.requirements.slice(0, 3)) {
    assert.equal(r.question, null);
    assert(r.evidence.every((e) => e.relation === 'context'));
    assert.match(r.reasoning, /comprehensive career record/);
  }
  const unconfirmed = validateEvaluation({ requirements: rows }, jd, truths);
  assert.equal(unconfirmed.requirements[0].outcome, 'UNKNOWN');
  assert.equal(unconfirmed.requirements[2].outcome, 'UNKNOWN');
});

test('semantic combination and independent frontend support do not inherit unrelated current-skill qualifiers', () => {
  const truths = [
    {
      truthId: 'offshore',
      statement:
        'The fictional candidate guided offshore engineering teams in India in a globally distributed environment.',
      state: 'accepted',
      qualifications: [],
    },
    {
      truthId: 'uk',
      statement: 'The fictional candidate advised UK leadership.',
      state: 'source_established',
      qualifications: [],
    },
    {
      truthId: 'ui',
      statement: 'A historical source lists Angular frontend work.',
      state: 'corrected',
      qualifications: ['Historical listing only.'],
    },
  ];
  const jd =
    'Collaborate with globally distributed teams across multiple time zones. Modern frontend familiarity and current backend proficiency.';
  const a = requirement(
    'r1',
    'Collaborate with globally distributed teams across multiple time zones.',
    'MET',
    truths.slice(0, 2).map((t) => ({ truthId: t.truthId, quote: t.statement, relation: 'meets' })),
  );
  const b = {
    ...requirement('r3', jd.split('. ')[1], 'MET', [
      { truthId: 'ui', quote: truths[2].statement, relation: 'meets' },
    ]),
    requirement: 'Modern frontend familiarity',
    currentEvidenceRequired: false,
  };
  const result = validateEvaluation({ requirements: [a, b] }, jd, truths);
  assert.deepEqual(
    result.requirements.map((r) => r.outcome),
    ['MET', 'MET'],
  );
  // SCRUM-197: posting title/company survive only when the JD states them verbatim.
  const quotedTitle = jd.split(' ').slice(0, 2).join(' ');
  const named = validateEvaluation(
    { requirements: [a, b], jobTitle: quotedTitle, company: 'Invented Corp' },
    jd,
    truths,
  );
  assert.equal(named.jobTitle, quotedTitle);
  assert.equal(named.company, '');
  assert.equal(evaluationCard(named).jobTitle, quotedTitle);
  assert(result.requirements.every((r) => r.question === null));
  assert(result.requirements.every((r) => r.materialGaps.length === 0));
});

test('importance never changes complete-corpus professional gap classification, including compound parts', () => {
  const truths = [
    {
      truthId: 'study',
      statement: 'The fictional candidate designed comparative usability studies.',
      state: 'source_established',
      qualifications: [],
    },
  ];
  const jd =
    'Statistics knowledge. Experimental design. Current PhD enrollment. Future full-time availability.';
  const rows = ['required', 'preferred', 'unspecified'].map((importance, i) => ({
    ...requirement('gap' + i, 'Statistics knowledge', 'UNKNOWN', [
      { truthId: 'study', quote: truths[0].statement, relation: 'context' },
    ]),
    importance,
    materialGaps: ['Statistics knowledge.'],
  }));
  rows.push({
    ...requirement('phd', 'Current PhD enrollment', 'UNKNOWN'),
    importance: 'preferred',
    currentEvidenceRequired: true,
    materialGaps: ['PhD enrollment.'],
  });
  rows.push({
    ...requirement('available', 'Future full-time availability', 'UNKNOWN'),
    importance: 'preferred',
    kind: 'situational',
    materialGaps: ['Future availability.'],
  });
  rows.push({
    ...requirement('design', 'Experimental design', 'MET', [
      { truthId: 'study', quote: truths[0].statement, relation: 'meets' },
    ]),
    importance: 'preferred',
  });
  const result = validateEvaluation({ requirements: rows }, jd, truths, {
    professionalInventory: 'complete',
    authority: 'Fictional owner approval',
  });
  assert.deepEqual(
    result.requirements.map((r) => r.outcome),
    ['NOT MET', 'NOT MET', 'NOT MET', 'NOT MET', 'UNKNOWN', 'MET'],
  );
  assert.deepEqual(
    result.requirements.slice(0, 3).map((r) => r.importance),
    ['required', 'preferred', 'unspecified'],
  );
  assert(result.requirements.slice(0, 4).every((r) => r.question === null));
  assert.equal(result.requirements[4].question, null);
  const incomplete = validateEvaluation({ requirements: rows }, jd, truths);
  assert(incomplete.requirements.slice(0, 4).every((r) => r.outcome === 'UNKNOWN'));
});

test('functional language matching can combine education and substantive use without claiming a certified level', () => {
  const truths = [
    {
      truthId: 'degree',
      statement: 'The fictional candidate completed English-language university education.',
      state: 'source_established',
      qualifications: [],
    },
    {
      truthId: 'work',
      statement: 'The fictional candidate teaches and advises cross-functional teams in English.',
      state: 'accepted',
      qualifications: [],
    },
  ];
  const jd =
    'Professional English proficiency. Certified CEFR C2 English. Future internship location.';
  const rows = [
    {
      ...requirement(
        'language',
        'Professional English proficiency',
        'MET',
        truths.map((t) => ({ truthId: t.truthId, quote: t.statement, relation: 'meets' })),
      ),
      currentEvidenceRequired: true,
    },
    {
      ...requirement('certificate', 'Certified CEFR C2 English', 'UNKNOWN'),
      importance: 'preferred',
      materialGaps: ['CEFR C2 certification.'],
    },
    {
      ...requirement('where', 'Future internship location', 'UNKNOWN'),
      kind: 'situational',
      importance: 'unspecified',
    },
  ];
  const result = validateEvaluation({ requirements: rows }, jd, truths, {
    professionalInventory: 'complete',
    authority: 'Fictional owner approval',
  });
  assert.deepEqual(
    result.requirements.map((r) => r.outcome),
    ['MET', 'NOT MET', 'UNKNOWN'],
  );
  assert.equal(result.requirements[0].question, null);
  assert(result.requirements[0].evidence.every((e) => truths.some((t) => t.statement === e.quote)));
});
test('qualified activities cannot borrow scale from an unrelated project; partial matches survive', () => {
  const truths = [
    {
      truthId: 'enterprise',
      statement: 'Designed UX for an enterprise insurance product.',
      state: 'accepted',
      qualifications: [],
    },
    {
      truthId: 'portfolio',
      statement: 'Designed and operated an independent production portfolio application.',
      state: 'source_established',
      qualifications: [],
    },
  ];
  const jd =
    'Design and operate production systems at enterprise scale. Enterprise UX design. Independent production operation.';
  const cite = (i) => ({
    truthId: truths[i].truthId,
    quote: truths[i].statement,
    relation: 'meets',
  });
  // Semantic assessment reports the missing context linkage. The server must not
  // allow individually true citations to override that material gap.
  const rows = [
    {
      ...requirement('qualified', jd.split('. ')[0], 'MET', [cite(0), cite(1)]),
      materialGaps: [
        'Operating responsibility at enterprise scale is not established for either undertaking.',
      ],
    },
    requirement('design', 'Enterprise UX design', 'MET', [cite(0)]),
    requirement('operation', 'Independent production operation', 'MET', [cite(1)]),
  ];
  const result = validateEvaluation({ requirements: rows }, jd, truths, {
    professionalInventory: 'complete',
    authority: 'Fixture approval',
  });
  assert.deepEqual(
    result.requirements.map((r) => r.outcome),
    ['NOT MET', 'MET', 'MET'],
  );
  assert.equal(result.requirements[0].evidence.length, 2);
  assert(result.requirements[0].evidence.every((e) => e.relation === 'context'));
  assert.equal(result.requirements[0].question, null);
  assert.equal(
    validateEvaluation({ requirements: rows }, jd, truths).requirements[0].outcome,
    'UNKNOWN',
  );
});

test('concrete delivery implementation can establish a generic qualification without specialist inflation', () => {
  const truths = [
    {
      truthId: 'listed',
      statement: 'A historical source lists CI/CD collaboration.',
      state: 'source_established',
      qualifications: ['Source-listed skill; no unsupported current-use inference.'],
    },
    {
      truthId: 'chain',
      statement:
        'Implemented an automated publication workflow with production deployment integration for an independent web product.',
      state: 'source_established',
      qualifications: [],
    },
    {
      truthId: 'quality',
      statement: 'Implemented build validation and live publication verification in that workflow.',
      state: 'accepted',
      qualifications: [],
    },
  ];
  const jd =
    'Implement CI/CD pipelines and modern software delivery practices. Implement enterprise device-fleet CI/CD pipelines.';
  const evidence = truths
    .slice(1)
    .map((t) => ({ truthId: t.truthId, quote: t.statement, relation: 'meets' }));
  const rows = [
    requirement(
      'generic',
      jd.split('. ')[0],
      'MET',
      evidence,
      'Concrete delivery implementation establishes the generic requirement at independent web-product scope, beyond the skill-list collaboration label.',
    ),
    {
      ...requirement(
        'specialist',
        'Implement enterprise device-fleet CI/CD pipelines',
        'MET',
        evidence,
      ),
      materialGaps: ['Enterprise device-fleet pipeline implementation.'],
    },
  ];
  const result = validateEvaluation({ requirements: rows }, jd, truths, {
    professionalInventory: 'complete',
    authority: 'Fixture approval',
  });
  assert.deepEqual(
    result.requirements.map((r) => r.outcome),
    ['MET', 'NOT MET'],
  );
  assert.deepEqual(
    result.requirements[0].evidence.map((e) => e.truthId),
    ['chain', 'quality'],
  );
  assert(result.requirements[1].evidence.every((e) => e.relation === 'context'));
  assert.equal(result.requirements[0].question, null);
});

test('invalid references, provider failures and LoT changes fail closed without automatic paid retry', async () => {
  for (const mode of ['bad-id', 'bad-quote', 'failure', 'changed']) {
    const f = await fixture((jd, truths, ids, state) => {
      if (mode === 'failure') throw Error('Private provider failure');
      if (mode === 'changed')
        state.db
          .prepare(
            "INSERT INTO thingamajob_truth_usage VALUES('workspace-one',?,1,'private_only',NULL,NULL,'Owner change','Authorization',unixepoch())",
          )
          .run(ids[0]);
      const r = valid(jd, truths, ids);
      if (mode === 'bad-id') r.requirements[0].evidence[0].truthId = 'other-client';
      if (mode === 'bad-quote') r.requirements[0].evidence[0].quote = 'Invented';
      return r;
    });
    try {
      const r = await f.post(endpoint, { jobDescription: description });
      assert.equal(r.status, mode === 'changed' ? 409 : 503);
      assert.equal(
        f.db.prepare('SELECT state FROM thingamajob_jd_evaluations').get().state,
        'failed',
      );
      const diagnostic = f.db
        .prepare('SELECT stage,code,details_json FROM thingamajob_jd_diagnostics')
        .get();
      assert.equal(diagnostic.stage, mode === 'failure' ? 'provider' : 'validation');
      assert.equal(JSON.stringify(diagnostic).includes('Private provider failure'), false);
      await f.post(endpoint, { jobDescription: description });
      assert.equal(f.calls, 1);
    } finally {
      f.db.close();
    }
  }
});

test('public failures retain private attempt/content/usage while diagnostics and responses remain content-free', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  for (const mode of ['provider', 'validation', 'diagnostic-store']) {
    const f = await fixture((jd, truths, ids) => {
      if (mode !== 'validation')
        throw new EvaluationUnavailable('provider_http', {
          httpStatus: 400,
          requestId: 'req_fixture',
          providerCode: 'invalid_json_schema',
          rawBody: 'Private provider payload and career text.',
        });
      const result = valid(jd, truths, ids);
      result.requirements[0].evidence[0].truthId = 'unknown-id';
      return result;
    });
    try {
      if (mode === 'diagnostic-store') f.db.exec('DROP TABLE thingamajob_jd_harness_diagnostics');
      const before = JSON.stringify(
        f.db.prepare('SELECT * FROM thingamajob_canonical_truth').all(),
      );
      const env = {
        ...f.env,
        JD_HARNESS_ENABLED: 'true',
        TEST_REFERENCE_WORKSPACE: 'workspace-one',
        JD_HARNESS_LIMIT: { limit: async () => ({ success: true }) },
        JD_CLIENT_LIMIT: { limit: async () => ({ success: true }) },
        PUBLIC_EVALUATIONS: f.env.PRIVATE_ORIGINALS,
        PRIVATE_ORIGINALS: undefined,
      };
      const response = await f.worker.fetch(
        new Request('https://djamespoer.com/test/thingamajob/evaluate', {
          method: 'POST',
          headers: { Origin: 'https://djamespoer.com', 'Content-Type': 'application/json' },
          body: JSON.stringify({ jobDescription: description }),
        }),
        env,
      );
      assert.equal(response.status, 503);
      const body = await response.json();
      assert.match(body.evaluationId, /^jd-[a-f0-9-]{36}$/);
      assert.match(body.error, /input is retained/);
      assert.match(body.error, /support reference/);
      assert.equal(JSON.stringify(body).includes('invalid_json_schema'), false);
      assert.equal(JSON.stringify(body).includes('Private'), false);
      if (mode !== 'diagnostic-store') {
        const record = f.db.prepare('SELECT * FROM thingamajob_jd_harness_diagnostics').get();
        assert.equal(record.reference_id, body.evaluationId);
        assert.equal(record.stage, mode);
        assert.equal(record.code, mode === 'provider' ? 'provider_http' : 'truth_citation');
        assert.equal(JSON.parse(record.details_json).canonicalTruthCount, 3);
        assert.equal(record.details_json.includes('Private'), false);
        assert.equal(record.details_json.includes(description), false);
      }
      assert.equal(
        JSON.stringify(f.db.prepare('SELECT * FROM thingamajob_canonical_truth').all()),
        before,
      );
      assert.equal(f.db.prepare('SELECT count(*) n FROM thingamajob_jd_evaluations').get().n, 0);
      assert.equal(f.calls, 1);
      const attempt = f.db.prepare('SELECT * FROM thingamajob_public_attempts').get();
      assert.equal(attempt.status, 'failed');
      assert.equal(JSON.parse(attempt.metadata_json).inputTokens, 200);
      assert.equal(attempt.expires_at - attempt.created_at, 90 * 86400);
      assert(f.objects.has('public-evaluations/v1/' + attempt.attempt_id + '/provider.json'));
      assert(f.objects.has('public-evaluations/v1/' + attempt.attempt_id + '/input.json'));
    } finally {
      f.db.close();
    }
  }
  assert(log.mock.calls.some((c) => c.arguments[0] === 'jd-harness-diagnostic-write-failed'));
  assert.equal(JSON.stringify(log.mock.calls).includes('Private'), false);
});
test('public summary keeps details private, preserves classification, and quota failure never calls the provider', async (t) => {
  t.mock.method(console, 'error', () => {});
  const f = await fixture(valid);
  try {
    let allowed = true;
    const env = {
      ...f.env,
      JD_HARNESS_ENABLED: 'true',
      TEST_REFERENCE_WORKSPACE: 'workspace-one',
      JD_HARNESS_LIMIT: { limit: async () => ({ success: allowed }) },
      JD_CLIENT_LIMIT: { limit: async () => ({ success: true }) },
      PUBLIC_EVALUATIONS: f.env.PRIVATE_ORIGINALS,
      PRIVATE_ORIGINALS: undefined,
    };
    const request = (key = crypto.randomUUID()) =>
      new Request('https://djamespoer.com/test/thingamajob/evaluate', {
        method: 'POST',
        headers: {
          Origin: 'https://djamespoer.com',
          'Content-Type': 'application/json',
          'Idempotency-Key': key,
        },
        body: JSON.stringify({ jobDescription: description }),
      });
    const before = JSON.stringify(f.db.prepare('SELECT * FROM thingamajob_canonical_truth').all());
    const response = await f.worker.fetch(request(), env);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(typeof body.summary, 'string');
    assert(!body.summary.includes('\n'));
    assert.equal(body.requirements, undefined);
    assert.equal(body.canonicalTruthCount, undefined);
    assert.deepEqual(
      Object.keys(body.card).filter((key) => key !== 'clarification').sort(),
      ['checked', 'company', 'jobTitle', 'learnerNote', 'met', 'strengths', 'verdict'],
    );
    assert.doesNotMatch(body.summary, /ramp.up/i);
    assert.match(body.summary, /Qualifications backed by his work: \d+ of \d+ checked\./);
    const stored = await env.PUBLIC_EVALUATIONS.get(
      'public-evaluations/v1/' + body.evaluationId + '/result.json',
    );
    assert(stored);
    const detail = JSON.parse(new TextDecoder().decode(await stored.arrayBuffer()));
    assert.equal(detail.jobDescription, description);
    assert.equal(detail.requirements.length, 4);
    assert.equal(detail.requirements[0].outcome, 'MET');
    assert.equal(detail.summary, body.summary);
    assert.equal(f.calls, 1);
    assert.equal((await f.worker.fetch(request(body.evaluationId), env)).status, 409);
    assert.equal(f.calls, 1);
    allowed = false;
    assert.equal((await f.worker.fetch(request(), env)).status, 429);
    assert.equal(f.calls, 1);
    allowed = true;
    const original = env.IDENTITY_DB.prepare.bind(env.IDENTITY_DB);
    env.IDENTITY_DB = {
      ...env.IDENTITY_DB,
      prepare(sql) {
        if (sql.includes('FROM thingamajob_workspaces w'))
          throw Error(
            "D1_ERROR: Your account has exceeded D1's free tier daily row read limit [7500]",
          );
        return original(sql);
      },
    };
    const unavailable = await f.worker.fetch(request(), env);
    assert.equal(unavailable.status, 503);
    const error = await unavailable.json();
    assert.match(error.error, /temporarily unavailable/);
    assert.match(error.error, /input is retained/);
    assert.match(error.evaluationId, /^jd-/);
    assert.equal(error.summary, undefined);
    assert.equal(f.calls, 1);
    assert.equal(
      JSON.stringify(f.db.prepare('SELECT * FROM thingamajob_canonical_truth').all()),
      before,
    );
  } finally {
    f.db.close();
  }
});

test('concise presentation separates required/preferred gaps, strengths and genuine clarification', () => {
  const rows = [
    {
      ...requirement('gap', 'Enterprise-scale operations', 'NOT MET'),
      materialGaps: ['Enterprise operating responsibility'],
    },
    { ...requirement('strength', 'Generic CI/CD implementation', 'MET'), evidence: [] },
    {
      ...requirement('location', 'Seattle attendance', 'UNKNOWN'),
      kind: 'situational',
      basis: 'explicit_incompatibility',
      evidence: [
        {
          truthId: 'fictional-constraint',
          quote: 'The fictional candidate accepts remote-only work.',
          relation: 'contradicts',
        },
      ],
      question: 'Can you work onsite in Seattle?',
    },
  ];
  const summary = evaluationSummary({ requirements: rows }, true);
  assert.match(summary, /^Good fit: meets 1 of 2/);
  assert.match(summary, /Ramp-up areas: Enterprise-scale operations/);
  assert.match(summary, /Strengths: Generic CI\/CD implementation/);
  assert.match(summary, /Can you work onsite in Seattle/);
  const preferred = evaluationSummary(
    { requirements: [{ ...rows[0], importance: 'preferred' }, rows[1]] },
    true,
  );
  assert.match(preferred, /Ramp-up areas: Enterprise-scale operations/);
  assert(!/James has/.test(preferred), 'The learner pitch is public-only');
  const pitched = evaluationSummary({ requirements: rows }, true, true);
  assert.match(pitched, /^Yes, James can do this job\. 1 of this role's qualifications is backed by his work\./);
  assert.doesNotMatch(pitched, /ramp.up|Enterprise-scale operations|\d+ of \d+/i);
  assert.match(
    pitched,
    /23\+ years of experience working with the web, including 15\+ years of professional experience.*learned on the job/,
  );
  assert.match(
    evaluationSummary({ requirements: [{ ...rows[0], importance: 'required' }] }, true, true),
    /^Yes, James can do this job\. James has/,
  );
  const card = evaluationCard({ requirements: rows });
  assert.equal(card.verdict, 'Yes, James can do this job.');
  assert.equal(card.met, 1);
  assert.deepEqual(card.strengths, [{ text: 'Generic CI/CD implementation', why: null, evidence: [] }]);
  assert.doesNotMatch(JSON.stringify(card), /rampUp|total|requiredMet|Enterprise-scale operations/i);
  assert.match(card.learnerNote, /15\+ years of professional/);
  assert.match(card.clarification, /Can you work onsite in Seattle/);
  assert.equal(rows[0].outcome, 'NOT MET');
});

test('Fullsteam-shaped retained regression separates routine logistics from actual qualification fit', () => {
  // Fictional evidence only; the real retained JD/result is verified privately.
  const truth = {
    truthId: 'frontend',
    statement: 'The fictional candidate implements HTML and JavaScript with version control.',
    state: 'source_established',
    qualifications: [],
  };
  const jd = 'HTML. JavaScript. Version control. Test automation development. Full-time. Remote.';
  const rows = ['HTML', 'JavaScript', 'Version control'].map((text, i) => ({
    ...requirement('skill' + i, text, 'MET', [
      { truthId: truth.truthId, quote: truth.statement, relation: 'meets' },
    ]),
    importance: 'unspecified',
  }));
  rows.push({
    ...requirement('test', 'Test automation development', 'NOT MET'),
    importance: 'unspecified',
    materialGaps: ['Automated test development.'],
  });
  for (const [id, text, kind, question] of [
    [
      'time',
      'Full-time',
      'current_state',
      'Are you currently available and willing to accept full-time employment?',
    ],
    ['remote', 'Remote', 'situational', 'Are you willing and able to work remotely?'],
  ])
    rows.push({
      ...requirement(id, text, 'UNKNOWN'),
      kind,
      materialGaps: ['Present willingness and availability not established.'],
      question,
    });
  const original = structuredClone(rows);
  const context = { professionalInventory: 'complete', authority: 'Fictional owner approval' };
  const result = validateEvaluation({ requirements: rows }, jd, [truth], context);
  assert.deepEqual(rows, original, 'Input/retained result must not be mutated');
  assert.deepEqual(
    result.requirements.slice(-2).map((r) => r.outcome),
    ['UNKNOWN', 'UNKNOWN'],
  );
  assert(
    result.requirements.slice(-2).every((r) => r.question === null && r.materialGaps.length === 0),
  );
  const summary = evaluationSummary(result, true);
  assert.match(summary, /^Strong fit: meets 3 of 4/);
  assert.match(summary, /Ramp-up areas: Test automation development/);
  assert.match(summary, /Strengths: /);
  assert(!/uncertain|full.time|remote|clarification/i.test(summary));
  // Routine UNKNOWNs alone must not lower an otherwise supported skill assessment.
  const qualified = evaluationSummary(
    {
      requirements: result.requirements
        .filter((r) => r.id !== 'test')
        .map((r) => ({ ...r, importance: 'required' })),
    },
    true,
  );
  assert.match(
    qualified,
    /^Strong fit: meets 3 of 3 listed qualifications, including 3 of 3 required/,
  );
  assert(!/uncertain|ramp-up|clarification/i.test(qualified));
});

test('explicit candidate constraints remain actionable logistics, without lowering qualifications', () => {
  const truths = [
    {
      truthId: 'skill',
      statement: 'The fictional candidate develops frontend applications.',
      state: 'accepted',
      qualifications: [],
    },
    {
      truthId: 'constraint',
      statement: 'The fictional candidate accepts only part-time employment.',
      state: 'accepted',
      qualifications: [],
    },
  ];
  const jd = 'Frontend development. Full-time.';
  const rows = [
    requirement('skill', 'Frontend development', 'MET', [
      { truthId: 'skill', quote: truths[0].statement, relation: 'meets' },
    ]),
    {
      ...requirement('constraint', 'Full-time', 'NOT MET', [
        { truthId: 'constraint', quote: truths[1].statement, relation: 'contradicts' },
      ]),
      kind: 'preference',
    },
  ];
  const result = validateEvaluation({ requirements: rows }, jd, truths);
  assert.equal(result.requirements[1].outcome, 'NOT MET');
  assert.match(result.requirements[1].question, /stated constraint/);
  const summary = evaluationSummary(result, false);
  assert.match(summary, /^Strong fit: meets 1 of 1/);
  assert.match(summary, /Logistical clarification needed/);
  assert(!/ramp-up/i.test(summary));
});

test('material professional uncertainty stays honest while logistics cannot become strengths or gaps', () => {
  const truths = [
    {
      truthId: 'past',
      statement: 'The fictional candidate held a professional license in 2018.',
      state: 'accepted',
      qualifications: ['Historical license; current validity is unknown.'],
    },
  ];
  const jd = 'Active professional license. Experience with the platform. Remote.';
  const rows = [
    {
      ...requirement(
        'license',
        'Active professional license',
        'UNKNOWN',
        [{ truthId: 'past', quote: truths[0].statement, relation: 'context' }],
        'Current license validity is unresolved.',
        true,
      ),
      basis: 'historical_current_uncertainty',
    },
    {
      ...requirement('ambiguous', 'Experience with the platform', 'UNKNOWN'),
      kind: 'ambiguous',
      basis: 'ambiguous_requirement',
      question: 'Which professional platform does the requirement mean?',
    },
    { ...requirement('remote', 'Remote', 'UNKNOWN'), kind: 'situational' },
  ];
  const result = validateEvaluation({ requirements: rows }, jd, truths, {
    professionalInventory: 'complete',
    authority: 'Fictional owner approval',
  });
  assert.deepEqual(
    result.requirements.map((r) => r.outcome),
    ['UNKNOWN', 'UNKNOWN', 'UNKNOWN'],
  );
  assert(result.requirements.slice(0, 2).every((r) => r.question));
  assert.equal(result.requirements[2].question, null);
  const summary = evaluationSummary(result, true);
  assert.match(summary, /^Good fit: meets 0 of 2/);
  assert.match(summary, /Ramp-up areas: Active professional license/);
  // The JD-ambiguity question goes to the submitter; the candidate-proficiency one does not.
  assert.match(summary, /Clarification needed: Which professional platform/);
  // SCRUM-239: the public pitch and card never ask about qualifications; they read as ramp-up.
  assert(!/clarification/i.test(evaluationSummary(result, true, true)));
  assert.equal(evaluationCard(result).clarification, undefined);
  assert(!/license validity\?/i.test(summary));
  assert(!summary.includes('Remote'));
  assert.match(
    evaluationSummary({ requirements: [result.requirements[2]] }, true),
    /No professional qualifications were identified/,
  );
});

test('cross-origin, malformed scope/input, revoked membership and disabled TEST never invoke provider', async () => {
  const f = await fixture(valid);
  try {
    assert.equal(
      (await f.post(endpoint, { jobDescription: description, workspaceId: 'workspace-two' }))
        .status,
      400,
    );
    assert.equal((await f.post(endpoint, { jobDescription: 'short' })).status, 400);
    const cross = await signedEvidenceRequest(endpoint, 'one', {
      method: 'POST',
      headers: { Origin: 'https://evil.invalid' },
    });
    assert.equal((await f.worker.fetch(cross, f.env)).status, 403);
    assert.equal(
      (
        await f.worker.fetch(
          new Request('https://api-test.djamespoer.com' + endpoint, {
            method: 'POST',
            headers: { Origin: 'https://api-test.djamespoer.com' },
          }),
          f.env,
        )
      ).status,
      403,
    );
    assert.equal(
      (
        await f.worker.fetch(await signedEvidenceRequest(endpoint), {
          ...f.env,
          TEST_BOOTSTRAP_ENABLED: 'false',
        })
      ).status,
      404,
    );
    f.db.exec("UPDATE thingamajob_memberships SET active=0 WHERE actor_id='actor-one'");
    assert.equal((await f.post(endpoint, { jobDescription: description })).status, 403);
    assert.equal(f.calls, 0);
  } finally {
    f.db.close();
  }
});
test('reservation prevents concurrent provider calls and expired interrupted reservation is recoverable', async () => {
  let release;
  const wait = new Promise((r) => (release = r));
  const f = await fixture(async (...args) => {
    await wait;
    return valid(...args);
  });
  try {
    const first = f.post(endpoint, { jobDescription: description }, 'first');
    while (!f.calls) await new Promise((r) => setTimeout(r, 1));
    assert.equal((await f.post(endpoint, { jobDescription: description }, 'second')).status, 409);
    assert.equal((await f.post(endpoint, { jobDescription: description }, 'first')).status, 202);
    release();
    assert.equal((await first).status, 200);
    assert.equal(f.calls, 1);
    f.db.exec("UPDATE thingamajob_jd_evaluations SET state='pending',created_at=unixepoch()-181");
    assert.equal((await f.post(endpoint, { jobDescription: description }, 'third')).status, 200);
    assert.equal(f.calls, 2);
  } finally {
    release();
    f.db.close();
  }
});
test('provider uses strict structured output, store:false and no tools, and never leaks upstream body', async () => {
  let body;
  const transport = async (url, init) => {
    assert.equal(url, 'https://api.openai.com/v1/responses');
    body = JSON.parse(init.body);
    return Response.json({
      status: 'completed',
      model: 'fictional-model',
      output: [
        { type: 'message', content: [{ type: 'output_text', text: '{"requirements":[]}' }] },
      ],
    });
  };
  await openAiReasoner('fictional-token', 'fictional-model', transport).evaluate(
    'Fictional JD',
    [],
  );
  assert.equal(body.store, false);
  assert.equal(body.tools, undefined);
  assert.equal(body.text.format.strict, true);
  await assert.rejects(() =>
    openAiReasoner('fictional', 'fictional', async () =>
      Response.json({ private: 'do not leak' }, { status: 429 }),
    ).evaluate('', []),
  );
});

test('citation choices are constrained compact refs and rebound only to real canonical IDs', async () => {
  let schema;
  const truths = [
    {
      truthId: 'fictional-canonical-uuid',
      statement: 'The candidate builds Angular applications.',
      state: 'source_established',
      qualifications: [],
    },
  ];
  const transport = async (_url, init) => {
    const request = JSON.parse(init.body);
    assert.equal(JSON.parse(request.input).canonicalTruths[0].truthId, 't1');
    assert.equal(JSON.parse(request.input).evaluationContext.professionalInventory, 'complete');
    assert(request.instructions.includes('absent_from_complete_record'));
    schema = request.text.format.schema;
    return Response.json({
      status: 'completed',
      model: 'fictional-model',
      output: [
        {
          type: 'message',
          content: [
            {
              type: 'output_text',
              text: JSON.stringify({
                requirements: [
                  requirement('r1', 'j1', 'MET', [{ truthId: 't1', relation: 'meets' }]),
                ],
              }),
            },
          ],
        },
      ],
    });
  };
  const raw = await openAiReasoner('fictional', 'fictional-model', transport).evaluate(
    description,
    truths,
    { professionalInventory: 'complete', authority: 'Fixture owner approval' },
  );
  assert.equal(raw.requirements[0].evidence[0].truthId, truths[0].truthId);
  assert.deepEqual(
    schema.properties.requirements.items.properties.evidence.items.properties.truthId.enum,
    ['t1'],
  );
  assert.equal(schema.properties.requirements.items.properties.requirement.enum, undefined);
  assert(schema.properties.requirements.items.required.includes('basis'));
  assert(schema.properties.requirements.items.required.includes('kind'));
  assert(schema.properties.requirements.items.required.includes('materialGaps'));
  assert.equal(validateEvaluation(raw, description, truths).requirements[0].outcome, 'MET');
});

test('public why is validated against meets citations and dropped without losing the strength', (t) => {
  const warning = t.mock.method(console, 'warn', () => {});
  const jd = 'Build accessible apps.';
  const cited = {
    truthId: 'fixture-exl-id',
    statement: 'At EXL, the candidate remediated 15 accessible application defects.',
    state: 'accepted',
    qualifications: [],
  };
  const context = {
    ...cited,
    truthId: 'fixture-context-id',
    statement: 'At EXL, the candidate documented 50 legacy components.',
  };
  const entry = requirement('r1', jd, 'MET', [
    { truthId: cited.truthId, quote: cited.statement, relation: 'meets' },
    { truthId: context.truthId, quote: context.statement, relation: 'context' },
  ]);
  const validate = (publicWhy) =>
    validateEvaluation({ requirements: [{ ...entry, publicWhy }] }, jd, [cited, context]);
  assert.equal(
    validate('James fixed 15 accessibility defects at EXL.').requirements[0].publicWhy,
    'James fixed 15 accessibility defects at EXL.',
  );
  for (const invalid of [
    'James ' + 'x'.repeat(155) + '.',
    'James established canonical support at EXL.',
    'James referenced fixture-exl-id at EXL.',
    'James referenced t1 at EXL.',
    'James fixed 50 accessibility defects at EXL.',
    'James fixed 1 accessibility defect at EXL.',
    'James fixed accessibility defects at EXL. He also documented them.',
  ]) {
    const result = validate(invalid);
    assert.equal(result.requirements[0].publicWhy, null);
    assert.equal(result.requirements[0].outcome, 'MET');
  }
  assert.equal(warning.mock.callCount(), 7);
  assert.equal(validateEvaluation({
    requirements: [{ ...requirement('r1', jd, 'UNKNOWN'), publicWhy: 'James worked at EXL.' }],
  }, jd, [cited]).requirements[0].publicWhy, null);
});

test('public evidence resolves only canonical meets statements through the ranked destination allowlist', () => {
  const jd = 'Build accessible apps.';
  const entries = [
    ['LifePRO and djamespoer.com', 'exl', 'EXL LifePRO', '/case-studies/exl'],
    ['Ascend', 'tcc', 'TCC Software Solutions', '/case-studies/tcc'],
    ['PowerSchool', 'ips', 'Indianapolis Public Schools', '/case-studies/ips'],
    ['D&R', 'dr', 'Dreyer & Reinbold', '/case-studies/dr'],
    ['Shady White Van', 'swv', 'Shady White Van', '/case-studies/shady-white-van'],
    ['Creative Town', 'creative-town', 'Creative Town', '/case-studies/creative-town'],
    ['Buildometer', 'buildometer', 'Buildometer', '/buildometer'],
    ['djamespoer.com', 'djamespoer', 'djamespoer.com', '/work/djamespoer'],
    ['Unmatched project', null],
  ];
  const truths = entries.map(([name], index) => ({
    truthId: 'fixture-private-id-' + index,
    statement: 'Private canonical text about ' + name + '.',
  }));
  const citations = truths.map((truth) => ({
    truthId: truth.truthId, quote: 'Private canonical text', relation: 'meets',
  }));
  const row = requirement('r1', jd, 'MET');
  for (const [index, [, id, label, href]] of entries.entries()) {
    const card = evaluationCard({ requirements: [{ ...row, evidence: [citations[index]] }] }, truths);
    assert.deepEqual(card.strengths[0].evidence, id ? [{ id, label, href }] : []);
  }
  const moreDr = { truthId: 'fixture-dr-second', statement: 'Another dealership statement.' };
  const card = evaluationCard({
    requirements: [{
      ...row,
      publicWhy: 'James built accessible apps at Dreyer & Reinbold.',
      evidence: [
        ...citations.slice(0, 5),
        citations[0],
        { truthId: moreDr.truthId, quote: moreDr.statement, relation: 'meets' },
        { ...citations[5], relation: 'contradicts' },
        { ...citations[6], relation: 'context' },
      ],
    }],
  }, [...truths, moreDr]);
  assert.deepEqual(card.strengths[0].evidence.map(({ id }) => id), ['dr', 'exl', 'tcc']);
  assert.doesNotMatch(JSON.stringify(card), /fixture-private-id|fixture-dr-second|Private canonical text|Another dealership statement/);
  const nonSupporting = evaluationCard({ requirements: [{
    ...row,
    evidence: [{ ...citations[5], relation: 'contradicts' }, { ...citations[6], relation: 'context' }],
  }] }, truths);
  assert.deepEqual(nonSupporting.strengths[0].evidence, []);
});


const outsetCases = [
  {
    posting: 'Strong proficiency with JavaScript/TypeScript, React, and Next.js.',
    dropped: 'Demonstrate strong proficiency with JavaScript and TypeScript',
  },
  {
    posting: 'Design, develop, and optimize intuitive, user-friendly frontend interfaces using React and Next.js.',
    dropped: 'Design, develop, and optimize intuitive, user-friendly frontend interfaces',
  },
];

for (const { posting, dropped } of outsetCases) {
  test('Outset extraction preserves React and Next.js: ' + posting, () => {
    const truth = {
      truthId: 'fixture-shady-white-van-react',
      statement: 'Fixture: James built and shipped the Shady White Van interfaces using React.',
      state: 'accepted',
      qualifications: [],
    };
    const evidence = [{ truthId: truth.truthId, quote: truth.statement, relation: 'meets' }];
    const languages = posting.startsWith('Strong') ? ['JavaScript', 'TypeScript'] : [];
    const languageTruths = languages.map((name) => ({
      truthId: 'fixture-' + name.toLowerCase(),
      statement: 'Fixture: James has extensive professional experience implementing interfaces with ' + name + '.',
      state: 'accepted',
      qualifications: [],
    }));
    const truths = [truth, ...languageTruths];
    const validate = (requirements) => validateEvaluation({ requirements }, posting, truths, {
      professionalInventory: 'complete',
    });
    assert.throws(
      () => validate([{ ...requirement('r1', posting, 'MET', evidence), requirement: dropped }]),
      { code: 'named_framework_coverage' },
    );
    assert.throws(
      () => validate([{ ...requirement('r1', posting, 'MET', evidence), requirement: 'Use React and Next.js' }]),
      { code: 'named_framework_coverage' },
    );
    const named = (id, label) => ({
      ...requirement(id, posting, 'MET', evidence),
      requirement: posting.startsWith('Strong')
        ? 'Strong proficiency with ' + label
        : 'Build user-friendly frontend interfaces using ' + label,
    });
    const languageRows = languages.map((name, index) => {
      const { truthId, statement: quote } = languageTruths[index];
      return {
        ...named('r' + (index + 3), name),
        evidence: [{ truthId, quote, relation: 'meets' }],
      };
    });
    const result = validate([named('r1', 'React'), named('r2', 'Next.js'), ...languageRows]);
    assert.deepEqual(result.requirements.map(({ outcome }) => outcome), [
      'MET', 'NOT MET', ...languages.map(() => 'MET'),
    ]);
    const card = evaluationCard(result, truths);
    assert.equal(card.checked, 2 + languages.length);
    assert.equal(card.met, 1 + languages.length);
    assert.match(card.strengths[0].text, /React/);
    assert.equal(card.strengths[0].evidence[0].href, '/case-studies/shady-white-van');
    assert.doesNotMatch(JSON.stringify(card), /Next\.js|private|fixture-shady-white-van-react/);
    assert.ok(evaluationSummary(result, true, true).includes(card.met + ' of ' + card.checked + ' checked'));
    assert.match(result.requirements[1].requirement, /Next\.js/);
    assert.equal(result.requirements[1].evidence[0].relation, 'context');
  });
}
