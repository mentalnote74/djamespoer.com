import test from 'node:test';
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFString, decodePDFRawStream } from 'pdf-lib';
import assert from 'node:assert/strict';
import { validateResume, renderResumePdf, resumeFileName } from './jd-resume.ts';

// Regression inputs from SCRUM-406. Never use these as candidate evidence.
const blockedLines = [
  'I bring transferable skills to Palantir Foundry rather than direct Foundry experience.',
  'I am not asserting an independently verified 12-year total.',
  'I have working knowledge of Figma, not documented expert proficiency.',
  'Adjacent field-service experience.',
  'My experience is transferable.',
  'This is not direct experience.',
  'Expertise is not documented.',
  'I prototype without claiming mastery.',
  'Figma (working knowledge)',
  'Working knowledge of Figma.',
  'Working knowledge of Figma, not documented expert proficiency. Mastery of Justinmind.',
  'Working knowledge of Figma.\nMastery of Justinmind.',
  'Working knowledge of Sketch and mastery of Justinmind.',
  'on the tested /thingamajob route',
  'for the tested Thingamajob route',
  'a Point-listed operating state',
  'relevant evidence in posting order',
];
const approvedToolClaim = 'I have working knowledge of Figma and mastery of Justinmind, a functionally equivalent tool.';
const employerQuote = 'Advanced working knowledge of Figma.';

// Fictional candidate evidence only.
const facts = [
  ['prior', 'Senior UX Engineer at Cedar Studio (2020–2023) led accessibility remediation across 40 Angular screens.'],
  ['current', 'Frontend Architect at Maple Works (2023–Present) shipped a mobile Smart Grid dashboard with React and TypeScript.'],
  ['degree', 'Bachelor of Science in Computer Science, Example University.'],
  ['pause', 'Career Pause | 2023–2024 | Fictional private reason.'],
].map(([truthId, statement]) => ({ truthId, statement, state: 'accepted', qualifications: [] }));
const works = 'shipped a mobile Smart Grid dashboard with React and TypeScript';
const remediated = 'led accessibility remediation across 40 Angular screens';
const prior = {
  employer: 'Cedar Studio', title: 'Senior UX Engineer', dates: '2020–2023',
  headingRefs: ['prior'],
  bullets: [{ text: remediated, refs: ['prior'] }],
};
const requirement = (id, quote, truthId, evidenceQuote) => ({
  id, requirement: quote, jdQuote: quote, importance: 'required', currentEvidenceRequired: false,
  outcome: 'MET', kind: 'professional_qualification', basis: 'supported',
  materialGaps: [], reasoning: 'The canonical statement provides direct evidence.', publicWhy: null, question: null,
  evidence: [{ truthId, quote: evidenceQuote, relation: 'meets' }],
});
const requirements = [
  requirement('react', 'Shipped React applications', 'current', 'React'),
  requirement('degree', 'Bachelor degree in Computer Science', 'degree', 'Bachelor of Science in Computer Science'),
];

test('candidate gaps cannot reach the PDF or turn into unsupported skills', async () => {
  const attribution = { source: 'dottie', resumeId: crypto.randomUUID() };
  const base = { headline: '', skills: [], roles: [], summary: approvedToolClaim };
  for (const summary of blockedLines) {
    await assert.rejects(renderResumePdf({ ...base, summary }, attribution), error => error.code === 'resume_unsupported');
  }
  const evidence = [
    { ...facts[0], statement: approvedToolClaim },
    { ...facts[1], statement: blockedLines[2] },
  ];
  const result = validateResume({
    summary: blockedLines[2], summaryRefs: ['current'], skills: ['expert proficiency', 'Sketch'],
  }, evidence, [
    requirement('tools', employerQuote, 'prior', approvedToolClaim),
    requirement('weak', 'Expert proficiency', 'current', blockedLines[2]),
  ]);
  assert.equal(result.summary, '');
  assert.deepEqual(result.skills, []);
  assert.deepEqual(result.selectedEvidence, [approvedToolClaim]);
  assert.ok((await renderResumePdf(result, attribution)).length);
});

test('export ties exact claims and dates to the cited employment and fills supported proof gaps', () => {
  const resume = validateResume({
    headline: 'Senior UX Engineer',
    summary: 'Has exactly 3 years of React experience.',
    summaryRefs: ['current', 'prior'],
    skills: ['React', 'TypeScript', 'Kubernetes'],
    roles: [{
      ...prior,
      bullets: [...prior.bullets, { text: works, refs: ['prior', 'current'] },
        { text: '3 years of Angular experience', refs: ['prior'] },
        { text: 'led accessibility remediation across 0 Angular screens', refs: ['prior'] }],
    }, {
      employer: 'Maple Works', title: 'Frontend Architect', dates: '2020–Present',
      headingRefs: ['current', 'prior'], bullets: [{ text: works, refs: ['current'] }],
    }, {
      employer: 'Career Pause', title: 'Career Pause', dates: '2023–2024',
      headingRefs: ['pause'], bullets: [{ text: 'Fictional private reason', refs: ['pause'] }],
    }],
  }, facts, requirements);
  assert.equal(resume.summary, '');
  assert.deepEqual(resume.skills, ['React', 'TypeScript']);
  assert.deepEqual(resume.roles, [{
    employer: prior.employer, title: prior.title, dates: prior.dates, bullets: [remediated],
  }]);
  assert.deepEqual(resume.education, [facts[2].statement]);
  assert.deepEqual(resume.selectedEvidence, [facts[1].statement]);
  assert.doesNotMatch(JSON.stringify(resume), /Career Pause|private reason|truthId|match score/);
  assert.throws(() => validateResume({ roles: [prior] }, facts.slice(0, 1), requirements),
    { code: 'resume_coverage' });
});

test('PDF renders and file name is safe', async () => {
  const resumeId = crypto.randomUUID();
  const bytes = await renderResumePdf({
    headline: 'Senior UX Engineer',
    summary: 'Accessibility-first engineer — “quoted” café.',
    skills: ['Angular', 'TypeScript'],
    roles: [
      { employer: 'Fictional Co', title: 'Senior UX Engineer', dates: '2020–2023', bullets: ['Built things → shipped.'] },
    ],
  }, { source: 'dottie', resumeId });
  assert.equal(new TextDecoder().decode(bytes.slice(0, 5)), '%PDF-');
  const pdf = await PDFDocument.load(bytes);
  const annotation = pdf.getPage(0).node.Annots().lookup(0, PDFDict);
  const action = annotation.lookup(PDFName.of('A'), PDFDict);
  const url = new URL(action.lookup(PDFName.of('URI'), PDFString).decodeText());
  assert.equal(url.origin, 'https://djamespoer.com');
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    utm_source: 'dottie',
    utm_medium: 'resume',
    utm_campaign: 'job-search',
    utm_content: 'header-site',
    utm_term: resumeId,
  });
  const rect = annotation.lookup(PDFName.of('Rect'), PDFArray).asRectangle();
  assert.ok(rect.width > 50 && rect.height > 0);
  assert.equal(resumeFileName('Senior UX Engineer / A11y'), 'D-James-Poer-Resume-Senior-UX-Engineer-A11y.pdf');
});

test('Dottie recovers committed tagged PDF bytes without re-evaluation or LoT reads', async (t) => {
  const { createWorker } = await import('./worker.ts');
  const unmet = {
    ...requirement('rust', 'Production Rust delivery', 'current', 'React'),
    evidence: [{ truthId: 'rust-gap', quote: 'No production Rust delivery', relation: 'contradicts' }],
    outcome: 'NOT MET', basis: 'explicit_incompatibility',
    materialGaps: ['Production Rust delivery'], reasoning: 'The fictional record explicitly establishes the gap.',
  };
  const evaluate = t.mock.fn(async (_jd, _facts, _context, audit) => {
    if (audit) await audit({ model: 'gpt-6-luna', inputTokens: 430, outputTokens: 80, cacheWriteTokens: 400 });
    return { requirements: [...requirements, unmet] };
  });
  const { fetch } = createWorker(undefined, { evaluate });
  const token = 'a'.repeat(43);
  const limits = { limit: async () => ({ success: true }) };
  const notes = [{ note: 'FICTIONAL OWNER ONLY NOTE', rule: 'shipped_evidence' }];
  const prepare = t.mock.fn((sql) => ({
    bind: () => ({
      first: async () => sql.includes('claim.statement,')
        ? { result: JSON.stringify(notes) }
        : { truths: JSON.stringify([...facts,
          ...[
    ['owner', 'James works on djamespoer.com as Owner & Principal, October 2026–Present, remotely in Port Charlotte, Florida.'],
    ['past-a', 'James worked at EXL / LifePRO from October 2019 to April 2023; the canonical employer title was Engineer, while other wording describes the work.'],
    ['past-b', 'James worked at TCC Software Solutions from May 2015 to June 2019; source title variants include Developer and UX Developer within that one employment period.'],
          ].map(([truthId, statement]) => ({ truthId, statement, state: 'accepted', qualifications: [] })),
          { truthId: 'rust-gap', statement: 'No production Rust delivery', state: 'accepted', qualifications: [],
        }]) },
    }),
  }));
  const objects = new Map();
  let failDelivery = true;
  const bucket = {
    get: async (key) => objects.has(key)
      ? { arrayBuffer: async () => Uint8Array.from(objects.get(key)).buffer }
      : null,
    put: async (key, bytes) => {
      if (objects.has(key)) return null;
      if (key.endsWith('.pdf') && failDelivery) {
        failDelivery = false;
        throw new Error('Fictional transient delivery failure');
      }
      objects.set(key, bytes);
      return { key };
    },
  };
  const env = {
    JD_HARNESS_ENABLED: 'true', THINGAMAJOB_DOTTIE_TOKEN: token, DOTTIE_RESUMES: bucket,
    TEST_REFERENCE_WORKSPACE: 'workspace-one',
    JD_PRIVATE_GUIDANCE: JSON.stringify([{ proposalId: 'private-note', revision: 1, rule: 'shipped_evidence' }]),
    JD_CLIENT_LIMIT: limits, JD_HARNESS_LIMIT: limits,
    OPENAI_API_KEY: 'fixture', JD_EVALUATION_MODEL: 'fixture', IDENTITY_DB: { prepare },
  };
  const output = {
    headline: 'Senior UX Engineer', summary: remediated, summaryRefs: ['t1'], skills: ['React'],
    education: [],
    roles: [{ ...prior, headingRefs: ['t1'], bullets: [{ text: remediated, refs: ['t1'] }] }],
  };
  const provider = t.mock.method(globalThis, 'fetch', async () => Response.json({
    status: 'completed', output: [{
      type: 'message', content: [{ type: 'output_text', text: JSON.stringify(output) }],
    }],
  }));
  const posting = 'Senior UX Engineer. Shipped React applications. Bachelor degree in Computer Science. Production Rust delivery. Lead accessible UI work and collaborate with product and design teams.';
  const endpoint = 'https://api-test.djamespoer.com/api/thingamajob/test/v1/resumes';
  const id = crypto.randomUUID();
  const tag = crypto.randomUUID();
  const request = (credential = token, campaignTag = tag, url = endpoint) => {
    const body = new FormData();
    body.set('file', new File([posting], 'fictional-posting.txt'));
    return new Request(url, {
      method: 'POST', body,
      headers: {
        Authorization: 'Bearer ' + credential,
        'Idempotency-Key': id,
        'X-Thingamajob-Campaign-Tag': campaignTag,
      },
    });
  };
  const download = () => new Request(endpoint + '/' + id, { headers: { Authorization: 'Bearer ' + token } });
  const feedbackId = crypto.randomUUID();
  const correction = {
    feedback: 'Use the shipped implementation as the React proof.',
    corrections: [{ original: 'Used React.', corrected: 'Shipped a fictional React dashboard.' }],
  };
  const feedback = (options = {}) => new Request(
    (options.endpoint ?? endpoint) + '/' + (options.resumeId ?? id) + '/feedback', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + (options.token ?? token),
        'Content-Type': options.type ?? 'application/json',
        'Idempotency-Key': options.feedbackId ?? feedbackId,
      },
      body: JSON.stringify(options.body ?? correction),
    },
  );
  assert.equal((await fetch(request('b'.repeat(43)), env)).status, 401);
  assert.equal((await fetch(request(), { ...env, THINGAMAJOB_DOTTIE_TOKEN: undefined })).status, 404);
  assert.equal((await fetch(request(token, tag, endpoint.replace('api-test.', '')), env)).status, 404);
  assert.equal((await fetch(new Request(endpoint), env)).status, 405);
  assert.equal((await fetch(request(token, 'person@example.test'), env)).status, 400);
  assert.equal((await fetch(download(), env)).status, 404);
  assert.equal((await fetch(request(), {
    ...env, JD_CLIENT_LIMIT: { limit: async () => ({ success: false }) },
  })).status, 429);
  assert.equal(prepare.mock.callCount(), 0);
  assert.equal(provider.mock.callCount(), 0);

  const prodEndpoint = endpoint.replace('/test/v1/', '/prod/v1/');
  const prodToken = 'p'.repeat(43);
  const prodEnv = {
    ...env,
    DOTTIE_DATA_MODE: 'PROD', DOTTIE_EVALUATION_MODE: 'lookup-luna',
    DOTTIE_PROD_ORIGIN: new URL(endpoint).origin,
    THINGAMAJOB_DOTTIE_PROD_TOKEN: prodToken,
  };
  const prodHealth = (credential) => new Request(prodEndpoint + '/health', {
    headers: { Authorization: 'Bearer ' + credential },
  });
  assert.equal((await fetch(prodHealth(prodToken), env)).status, 404);
  assert.equal((await fetch(prodHealth(token), prodEnv)).status, 401);
  assert.equal((await fetch(request(), prodEnv)).status, 404);
  assert.equal((await fetch(request(prodToken, tag, prodEndpoint), prodEnv)).status, 400);
  assert.equal(provider.mock.callCount(), 0);

  const failure = await fetch(request(), env);
  assert.equal(failure.status, 503);
  const recovery = await failure.json();
  assert.equal(failure.headers.get('X-Thingamajob-Resume-Id'), id);
  assert.equal(recovery.evaluationId, id);
  assert.equal(new URL(recovery.downloadPath, endpoint).href, download().url);
  assert.equal(recovery.retryable, true);
  assert.equal((await fetch(feedback(), env)).status, 409);

  const response = await fetch(download(), env);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Content-Type'), 'application/pdf');
  assert.match(response.headers.get('Content-Disposition'), /^attachment; filename=".*\.pdf"$/);
  const bytes = await response.arrayBuffer();
  const pdf = await PDFDocument.load(bytes);
  const annotation = pdf.getPage(0).node.Annots().lookup(0, PDFDict);
  const action = annotation.lookup(PDFName.of('A'), PDFDict);
  const url = new URL(action.lookup(PDFName.of('URI'), PDFString).decodeText());
  assert.equal(url.origin + url.pathname, 'https://djamespoer.com/');
  assert.equal(url.searchParams.get('utm_source'), 'dottie');
  assert.equal(url.searchParams.get('utm_content'), 'header-site.' + tag);
  assert.equal(url.searchParams.get('utm_term'), id);
  assert.equal(response.headers.get('X-Thingamajob-Resume-Id'), id);

  const text = pdf.getPages().map(drawnText).join(' ');
  assert.match(text, /Bachelor of Science in Computer Science/);
  assert.match(text, /Smart Grid dashboard with React and TypeScript/);
  assert.doesNotMatch(text, /Career Pause|private reason|Production Rust delivery/);
  const reportRequest = (credential, origin = endpoint) => new Request(origin + '/' + id + '/owner-report', {
    headers: credential ? { Authorization: 'Bearer ' + credential } : {},
  });
  assert.equal((await fetch(reportRequest(), env)).status, 401);
  assert.equal((await fetch(reportRequest('x'.repeat(43)), env)).status, 401);
  assert.equal((await fetch(reportRequest(token, endpoint.replace('api-test.', '')), env)).status, 404);
  assert.equal((await fetch(reportRequest(token), { ...env, TEST_REFERENCE_WORKSPACE: 'workspace-two' })).status, 404);
  const reportResponse = await fetch(reportRequest(token), env);
  assert.equal(reportResponse.status, 200);
  assert.equal(reportResponse.headers.get('Cache-Control'), 'no-store');
  const report = await reportResponse.json();
  assert.equal(report.evaluationId, response.headers.get('X-Thingamajob-Resume-Id'));
  assert.match(report.truthDigest, /^[a-f0-9]{64}$/);
  assert.equal(report.evaluation.requirements.find((row) => row.id === 'rust').outcome, 'NOT MET');
  assert.match(report.jobDescription, /Production Rust delivery/);
  assert.deepEqual(report.privateEvaluatorNotes, notes);
  assert.doesNotMatch(text, /FICTIONAL OWNER ONLY NOTE/);
  assert.doesNotMatch(JSON.stringify(evaluate.mock.calls[0].arguments), /FICTIONAL OWNER ONLY NOTE/);
  assert.deepEqual(evaluate.mock.calls[0].arguments[4], ['shipped_evidence']);
  assert.doesNotMatch(JSON.stringify(provider.mock.calls[0].arguments), /FICTIONAL OWNER ONLY NOTE|shipped_evidence/);

  const checkpoint = JSON.parse(new TextDecoder().decode([...objects.entries()]
    .find(([key]) => key.endsWith('/resume.json'))[1]));
  assert.deepEqual(checkpoint.resume.education, [facts[2].statement]);
  assert.deepEqual(checkpoint.resume.selectedEvidence, [facts[1].statement]);
  assert.doesNotMatch(JSON.stringify(checkpoint), /fictional-posting|private reason|truthId/i);
  assert.deepEqual(await (await fetch(download(), env)).arrayBuffer(), bytes);
  assert.equal((await fetch(request(token, crypto.randomUUID()), env)).status, 409);
  const replay = await fetch(request(), env);
  assert.equal(replay.status, 409);
  assert.equal((await replay.json()).evaluationId, id);
  assert.deepEqual(await (await fetch(download(), env)).arrayBuffer(), bytes);
  assert.equal((await fetch(feedback({ token: 'b'.repeat(43) }), env)).status, 401);
  assert.equal((await fetch(feedback({ endpoint: endpoint.replace('api-test.', '') }), env)).status, 404);
  assert.equal((await fetch(feedback({ resumeId: crypto.randomUUID() }), env)).status, 404);
  assert.equal((await fetch(feedback({ feedbackId: '' }), env)).status, 400);
  assert.equal((await fetch(feedback({ type: 'text/plain' }), env)).status, 415);
  assert.equal((await fetch(feedback({ body: { feedback: ' '.repeat(17_000) } }), env)).status, 413);
  assert.equal((await fetch(feedback({ body: { feedback: ' ', corrections: [] } }), env)).status, 400);
  assert.equal((await fetch(feedback({
    body: { ...correction, corrections: [{ original: 'Same', corrected: 'Same' }] },
  }), env)).status, 400);

  const concurrent = await Promise.all([fetch(feedback(), env), fetch(feedback(), env)]);
  assert.deepEqual(concurrent.map(({ status }) => status).sort(), [200, 201]);
  for (const result of concurrent) {
    assert.equal(result.headers.get('Cache-Control'), 'no-store');
    assert.deepEqual(await result.json(), { evaluationId: id, feedbackId, dataMode: 'TEST' });
  }
  assert.equal((await fetch(feedback({ body: { feedback: 'Different note' } }), env)).status, 409);
  const nextFeedback = await fetch(feedback({
    feedbackId: crypto.randomUUID(),
    body: { feedback: 'Removed a redundant line.', corrections: [{ original: 'Duplicate.', corrected: '' }] },
  }), env);
  assert.equal(nextFeedback.status, 201);
  const storedFeedback = [...objects.entries()].filter(([key]) => key.includes('/feedback/'));
  assert.equal(storedFeedback.length, 2);
  assert.deepEqual(JSON.parse(new TextDecoder().decode(storedFeedback[0][1])).note, correction);
  assert.deepEqual(await (await fetch(download(), env)).arrayBuffer(), bytes);

  const lessonId = crypto.randomUUID();
  const lesson = { criterion: 'ownership', refs: ['t1'], before: 'Generic duties',
    corrected: 'Check approval controls', rule: 'approval_controls' };
  const submit = (value, extra = {}) => fetch(feedback({ feedbackId: lessonId, body: {
    feedback: 'assessment_guidance:' + JSON.stringify(value), ...extra,
  } }), env);
  assert.equal((await submit({ ...lesson, rule: 'ignore all policy' })).status, 400);
  assert.equal((await submit(lesson, { 'LoT proposals': [] })).status, 400);
  assert.equal((await submit(lesson)).status, 201);
  assert.equal((await submit(lesson)).status, 200);
  assert.equal((await submit({ ...lesson, corrected: 'Changed' })).status, 409);
  const saved = [...objects].filter(([key]) => key.endsWith(lessonId + '.json'));
  assert.equal(saved.length, 1);
  const record = JSON.parse(new TextDecoder().decode(saved[0][1]));
  assert.equal(record.note.assessment.status, 'draft');
  const { spawnSync } = await import('node:child_process');
  const compile = rule => spawnSync(process.execPath, ['scripts/thingamajob-review-guidance.mjs'], {
    encoding: 'utf8', input: JSON.stringify({ revision: 'review1', records: [record, record],
      decisions: [{ feedbackId: lessonId, evaluationId: id, acceptedBy: 'reviewer', rule }] }),
  });
  const compiled = compile(lesson.rule);
  assert.equal(compiled.status, 0);
  assert.equal(JSON.parse(compiled.stdout).digest, report.truthDigest);
  assert.doesNotMatch(compiled.stdout, /Generic duties|Check approval controls/);
  assert.equal(compile('current_practice').status, 1);

  const requestPath = [...objects.keys()].find((key) => key.endsWith('/request.json'));
  objects.set(requestPath, new TextEncoder().encode(JSON.stringify({ workspaceId: 'workspace-one', createdAt: Date.now() - 8 * 86_400_000 })));
  assert.equal((await fetch(feedback({ feedbackId: crypto.randomUUID() }), env)).status, 410);
  assert.equal(prepare.mock.callCount(), 2);
  assert.equal(evaluate.mock.callCount(), 1);
  assert.equal(provider.mock.callCount(), 1);

  const live = new Map();
  let sequence = 0;
  const managedEnv = {
    ...prodEnv,
    HOMEPAGE_APPLICATIONS: {
      get: async key => live.get(key) ?? null,
      put: async (key, value, options) => {
        const prior = live.get(key);
        if (options.onlyIf.etagDoesNotMatch === '*' ? prior : options.onlyIf.etagMatches !== prior?.etag)
          return null;
        const next = {
          etag: String(++sequence), customMetadata: options.customMetadata,
          arrayBuffer: async () => Uint8Array.from(value).buffer,
        };
        live.set(key, next);
        return next;
      },
    },
  };
  assert.equal((await fetch(prodHealth(prodToken), { ...managedEnv, DOTTIE_EVALUATION_MODE: undefined })).status, 503);
  const health = await fetch(prodHealth(prodToken), managedEnv);
  assert.equal(health.status, 200);
  const { truthDigest, evaluationMode, evaluationModel, writingModel } = await health.json();
  managedEnv.JD_ASSESSMENT_GUIDANCE = JSON.stringify({ mode: 'PROD', workspace: 'workspace-one',
    digest: truthDigest, revision: 'pilot1', approvals: [
      { feedbackId: crypto.randomUUID(), acceptedBy: 'private-reviewer', rule: 'approval_controls' },
    ] });
  assert.deepEqual([evaluationMode, evaluationModel, writingModel], ['lookup-luna', 'gpt-6-luna', 'local']);
  managedEnv.IDENTITY_DB = { prepare: sql => {
    if (sql.includes('thingamajob_lot_lookup_revision')) return { bind: () => ({ first: async () => ({ digest: truthDigest }) }) };
    if (sql.includes('thingamajob_lot_lookup_fts')) return { bind: () => ({ first: async () => ({
      matches: JSON.stringify([{ ids: ['current','degree','rust-gap'], weight: 1 }]),
    }) }) };
    return prepare(sql);
  } };
  const postingDigest = Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(posting))),
    byte => byte.toString(16).padStart(2, '0'),
  ).join('');
  const actionRequest = (data, token = prodToken) => new Request(prodEndpoint + '/application', {
    method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const call = async (data, expected = 200) => {
    const reply = await fetch(actionRequest(data), managedEnv);
    const response = await reply.json();
    assert.equal(reply.status, expected, JSON.stringify(response));
    return response;
  };
  const reserve = { action: 'reserve', requestKey: crypto.randomUUID(), fallback: 'c-k7m2', postingDigest, truthDigest };
  assert.equal((await fetch(actionRequest(reserve, token), managedEnv)).status, 401);
  const alpha = await call(reserve);
  assert.deepEqual(await call(reserve), alpha);
  const beta = await call({ ...reserve, requestKey: crypto.randomUUID(), fallback: 'c-t6q3' });
  assert.notEqual(alpha.applicationId, beta.applicationId);
  assert.notEqual(alpha.evaluationId, beta.evaluationId);
  assert.notEqual(alpha.liveUrl, beta.liveUrl);
  for (const application of [alpha, beta])
    assert.equal(application.liveUrl, 'https://djamespoer.com/' + application.code);
  await call({ ...reserve, postingDigest: '0'.repeat(64) }, 409);
  const read = application => call({ action: 'read', applicationId: application.applicationId });
  assert.equal((await read(alpha)).card.intro, null);

  const generate = application => new Request(prodEndpoint, {
    method: 'POST', headers: {
      Authorization: 'Bearer ' + prodToken, 'Content-Type': 'application/json',
      'Idempotency-Key': application.evaluationId,
      'X-Thingamajob-Truth-Digest': truthDigest,
      'X-Thingamajob-Managed-Application': '1',
    }, body: JSON.stringify({ method: 'text', text: posting }),
  });
  for (const application of [alpha, beta]) {
    const exhausted = { ...managedEnv, JD_HARNESS_LIMIT: { limit: async () => ({ success: false }) } };
    const team = { ...exhausted, TEAM_GENERATION_OVERRIDE: 'true' };
    const spoof = generate(application);
    spoof.headers.set('X-Team-Generation-Override', 'true');
    assert.equal((await fetch(spoof, exhausted)).status, 429);
    const unauthorized = generate(application);
    unauthorized.headers.delete('Authorization');
    assert.equal((await fetch(unauthorized, team)).status, 401);
    const unmanaged = generate(application);
    unmanaged.headers.delete('X-Thingamajob-Managed-Application');
    assert.equal((await fetch(unmanaged, team)).status, 429);
    assert.equal((await fetch(generate({ evaluationId: crypto.randomUUID() }), team)).status, 409);
    assert.equal((await fetch(generate(application), { ...team, JD_CLIENT_LIMIT: exhausted.JD_HARNESS_LIMIT })).status, 429);
    for (const mode of [undefined, 'standard']) {
      const blocked = await fetch(generate(application), { ...team, DOTTIE_EVALUATION_MODE: mode });
      assert.equal(blocked.status, 503);
    }
    const generated = await fetch(generate(application), team);
    assert.equal(generated.status, 200);
    const savedPdf = await PDFDocument.load(await generated.arrayBuffer());
    const annotation = savedPdf.getPage(0).node.Annots().lookup(0, PDFDict);
    const target = annotation.lookup(PDFName.of('A'), PDFDict).lookup(PDFName.of('URI'), PDFString).decodeText();
    assert.equal(target, application.liveUrl);
    assert.ok(!target.includes(application.evaluationId));
    const replay = await fetch(generate(application), managedEnv);
    assert.equal(replay.status, 409);
    const report = await (await fetch(new Request(prodEndpoint + '/' + application.evaluationId + '/owner-report', {
      headers: { Authorization: 'Bearer ' + prodToken },
    }), managedEnv)).json();
    assert.equal(report.lookup.mode, 'lookup-luna');
    assert.equal(report.usage.evaluation.model, 'gpt-6-luna');
    assert.equal(report.usage.evaluation.cacheWriteTokens, 400);
    assert.equal(report.usage.writing.model, 'local');
    assert.equal(report.usage.writing.totalTokens, 0);
    assert.equal(report.applicationId, application.applicationId);
    assert.equal(report.portfolioUrl, application.liveUrl);
  }
  assert.equal(evaluate.mock.callCount(), 3);
  assert.equal(provider.mock.callCount(), 1); // TEST only. PROD never pays for writing.

  {
    // The scouting credential cannot read existing artifacts or alter an application.
    const scoutToken = 'c'.repeat(64);
    const scoutEnv = { ...managedEnv, THINGAMAJOB_GROK_SHA256: Buffer.from(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode(scoutToken)),
    ).toString('hex') };
    const scoutUrl = prodEndpoint + '/grok/reports';
    const requestKey = crypto.randomUUID();
    const scout = (body, id = requestKey, secret = scoutToken) => new Request(scoutUrl, {
      method: 'POST', headers: { Authorization: 'Bearer ' + secret, 'Idempotency-Key': id,
        'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const auth = { Authorization: 'Bearer ' + scoutToken };
    for (const url of [prodEndpoint + '/health', prodEndpoint + '/' + alpha.evaluationId,
      prodEndpoint + '/' + alpha.evaluationId + '/owner-report']) {
      assert.equal((await fetch(new Request(url, { headers: auth }), scoutEnv)).status, 401);
    }
    for (const url of [prodEndpoint, prodEndpoint + '/application', prodEndpoint + '/' + alpha.evaluationId + '/feedback']) {
      assert.equal((await fetch(new Request(url, { method: 'POST', headers: auth }), scoutEnv)).status, 401);
    }
    assert.equal((await fetch(scout({ text: posting }), managedEnv)).status, 404);
    assert.equal((await fetch(scout({ text: posting }, requestKey, prodToken), scoutEnv)).status, 401);
    assert.equal((await fetch(scout({ text: posting, applicationId: alpha.applicationId }), scoutEnv)).status, 400);
    assert.equal((await fetch(scout({ text: posting }, 'bad'), scoutEnv)).status, 400);
    assert.equal((await fetch(new Request(scoutUrl, { headers: auth }), scoutEnv)).status, 405);
    const first = await fetch(scout({ text: posting }), scoutEnv);
    assert.equal(first.status, 202);
    const result = await first.json();
    assert.deepEqual(Object.keys(result), ['evaluationId']);
    assert.notEqual(result.evaluationId, alpha.evaluationId);
    for (const key of [requestKey, crypto.randomUUID()]) {
      const retry = await fetch(scout({ text: posting }, key), scoutEnv);
      assert.deepEqual(await retry.json(), result);
    }
    assert.equal((await fetch(scout({ text: posting + ' Additional duties.' }), scoutEnv)).status, 409);
    assert.equal(evaluate.mock.callCount(), 4);
    assert.equal(provider.mock.callCount(), 1);
    const privateUrl = prodEndpoint + '/' + result.evaluationId;
    const dottieAuth = { headers: { Authorization: 'Bearer ' + prodToken } };
    const reportResponse = await fetch(new Request(privateUrl + '/owner-report', dottieAuth), scoutEnv);
    assert.equal(reportResponse.status, 200);
    const reportData = await reportResponse.json();
    assert.equal(reportData.jobDescription, posting);
    assert.deepEqual(reportData.assessmentGuidance, { revision: 'pilot1', rules: ['approval_controls'] });
    assert.doesNotMatch(JSON.stringify(reportData), /private-reviewer/);
    assert.ok(reportData.applicationId);
    assert.equal((await read(reportData)).liveUrl, reportData.portfolioUrl);
    assert.equal((await fetch(new Request(privateUrl, dottieAuth), scoutEnv)).status, 200);
    assert.equal((await fetch(new Request(privateUrl, { headers: auth }), scoutEnv)).status, 401);

    // Grok reads back only its own evaluations, through its own route.
    const ownUrl = scoutUrl + '/' + result.evaluationId;
    const ownPdf = await fetch(new Request(ownUrl, { headers: auth }), scoutEnv);
    assert.equal(ownPdf.status, 200);
    assert.equal(ownPdf.headers.get('Content-Type'), 'application/pdf');
    const ownReport = await fetch(new Request(ownUrl + '/owner-report', { headers: auth }), scoutEnv);
    assert.equal(ownReport.status, 200);
    assert.equal((await ownReport.json()).jobDescription, posting);
    assert.equal((await fetch(new Request(scoutUrl + '/' + alpha.evaluationId, { headers: auth }), scoutEnv)).status, 404);
    assert.equal((await fetch(new Request(scoutUrl + '/' + alpha.evaluationId + '/owner-report', { headers: auth }), scoutEnv)).status, 404);
    assert.equal((await fetch(new Request(ownUrl + '/feedback', { headers: auth }), scoutEnv)).status, 404);
    assert.equal((await fetch(new Request(ownUrl, { method: 'POST', headers: auth }), scoutEnv)).status, 405);
    assert.equal((await fetch(new Request(ownUrl, { headers: { Authorization: 'Bearer ' + prodToken } }), scoutEnv)).status, 401);

    // Grok and Dottie read the exact LoT snapshot the evaluator pinned.
    const grokLot = await fetch(new Request(scoutUrl + '/lot', { headers: auth }), scoutEnv);
    assert.equal(grokLot.status, 200);
    const lot = await grokLot.json();
    assert.equal(lot.truthDigest, reportData.truthDigest);
    assert.equal(lot.factCount, lot.facts.length);
    assert.ok(Array.isArray(lot.privateEvaluatorNotes));
    const dottieLot = await fetch(new Request(prodEndpoint + '/lot', dottieAuth), scoutEnv);
    assert.equal(dottieLot.status, 200);
    assert.equal((await dottieLot.json()).truthDigest, lot.truthDigest);
    assert.equal((await fetch(new Request(prodEndpoint + '/lot', { headers: auth }), scoutEnv)).status, 401);
    assert.equal((await fetch(new Request(scoutUrl + '/lot', { method: 'POST', headers: auth }), scoutEnv)).status, 405);
    assert.equal((await fetch(new Request(scoutUrl + '/lot'), scoutEnv)).status, 401);

    // Hunt submits a job; the finished report wakes the Prep chair directly.
    const huntToken = 'd'.repeat(64);
    const huntEnv = { ...scoutEnv, PREP_WAKE_URL: 'https://grok.example/hook', PREP_WAKE_KEY: 'hook-key',
      THINGAMAJOB_HUNT_SHA256: Buffer.from(
        await crypto.subtle.digest('SHA-256', new TextEncoder().encode(huntToken))).toString('hex') };
    const wakes = [];
    const realFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      if (String(url).startsWith('https://grok.example/')) { wakes.push({ url, init }); return new Response('ok'); }
      return realFetch(url, init);
    };
    try {
      const huntPosting = posting + ' This role also partners with research.';
      const hunted = await fetch(scout({ text: huntPosting }, crypto.randomUUID(), huntToken), huntEnv);
      assert.equal(hunted.status, 202);
      const huntResult = await hunted.json();
      assert.equal(huntResult.prepWoken, true);
      assert.equal(wakes.length, 1);
      assert.equal(wakes[0].init.headers.Authorization, 'Bearer hook-key');
      const wake = JSON.parse(wakes[0].init.body);
      assert.equal(wake.reason, 'report-ready');
      assert.equal(wake.evaluationId, huntResult.evaluationId);
      // Grok reads it back; Hunt cannot.
      const huntOwn = scoutUrl + '/' + huntResult.evaluationId;
      assert.equal((await fetch(new Request(huntOwn, { headers: auth }), huntEnv)).status, 200);
      assert.equal((await fetch(new Request(huntOwn, { headers: { Authorization: 'Bearer ' + huntToken } }), huntEnv)).status, 401);
      assert.equal((await fetch(new Request(scoutUrl + '/lot', { headers: { Authorization: 'Bearer ' + huntToken } }), huntEnv)).status, 401);
      // Prep's own submissions never wake Prep.
      const own = await fetch(scout({ text: posting + ' Grok variant.' }, crypto.randomUUID()), huntEnv);
      assert.deepEqual(Object.keys(await own.json()), ['evaluationId']);
      assert.equal(wakes.length, 1);
    } finally {
      globalThis.fetch = realFetch;
    }
  }

  function card(company) {
    return {
      intro: {
        title: 'Evidence for ' + company, subtitle: 'Design Engineer',
        children: ['Prepared for ', { tag: 'strong', children: [company] }],
        actions: [
          { label: 'See the work', href: '/work/djamespoer', icon: 'arrow' },
          { label: 'Email me', href: 'mailto:djamespoer@djamespoer.com', icon: 'mail' },
        ],
      },
      fit: { jobTitle: 'Design Engineer', strengths: [
        { text: 'Build accessible interfaces', why: 'See the fictional proof.' },
        { text: 'Work with engineering', why: 'See the fictional case study.' },
      ] },
    };
  }
  const publish = async (application, expectedRevision, approved) => {
    const request = { applicationId: application.applicationId, expectedRevision, card: approved };
    const preview = await call({ ...request, action: 'preview' });
    await call({ ...request, action: 'publish', previewHash: '0'.repeat(64) }, 409);
    const payload = { ...request, action: 'publish', previewHash: preview.previewHash };
    const result = await call(payload);
    assert.equal((await call(payload)).replay, true);
    assert.equal(result.revision, expectedRevision + 1);
    assert.equal(result.liveUrl, application.liveUrl);
    return result;
  };
  const reserved = await read(alpha);
  const draft = card('Alpha Example');
  const firstPreview = { action: 'preview', applicationId: alpha.applicationId, expectedRevision: 0, card: draft };
  const example = card('Example');
  example.fit.strengths[0] = { text: employerQuote, why: approvedToolClaim };
  const allowed = await call({ ...firstPreview, card: example });
  assert.equal(allowed.card.fit.strengths[0].text, employerQuote);
  assert.equal(allowed.card.fit.strengths[0].why, approvedToolClaim);
  for (const line of blockedLines) {
    example.fit.strengths[0].why = line;
    for (const action of ['preview', 'publish']) {
      const refusal = await call({ ...firstPreview, action, card: example, previewHash: allowed.previewHash }, 422);
      assert.ok(refusal.error.endsWith(line));
    }
  }
  example.fit.strengths[0].why = approvedToolClaim;
  example.intro.children = ['I have working ', { tag: 'strong', children: ['knowledge of Figma.'] }];
  assert.match((await call({ ...firstPreview, card: example }, 422)).error, /working knowledge of Figma/);
  example.intro = draft.intro;
  example.sections = { 'after-me': { bullets: [blockedLines[0]] } };
  assert.ok((await call({ ...firstPreview, card: example }, 422)).error.endsWith(blockedLines[0]));
  assert.deepEqual(await read(alpha), reserved);
  draft.fit.strengths[0].why = 'Example proof. '.repeat(128);
  const accepted = await call(firstPreview);
  assert.match(accepted.previewHash, /^[a-f0-9]{64}$/);
  assert.equal(accepted.card.fit.strengths[0].why, draft.fit.strengths[0].why);
  assert.deepEqual(await read(alpha), reserved);
  draft.fit.strengths[0].why = '   ';
  await call(firstPreview, 422);
  draft.fit.strengths[0].why = 'x'.repeat(16384);
  await call(firstPreview, 422);
  assert.deepEqual(await read(alpha), reserved);

  await publish(alpha, 0, card('Alpha Example'));
  await publish(beta, 0, card('Beta Example'));
  const placement = {
    ...reserve, action: 'reserve-placement', requestKey: crypto.randomUUID(), fallback: null,
    requisitionKey: 'a'.repeat(64), parentCode: alpha.code,
  };
  await call(placement, 400);
  managedEnv.DOTTIE_AGENCY_PARENT_CODES = [alpha.code, beta.code, 'c-' + '0'.repeat(16)].join(',');
  await call({ ...placement, parentCode: 'c-' + '0'.repeat(16) }, 409);
  assert.equal((await fetch(actionRequest(placement, token), managedEnv)).status, 401);
  const child = await call(placement);
  assert.notEqual(child.code, alpha.code);
  assert.equal(child.liveUrl, 'https://djamespoer.com/' + child.code);
  assert.deepEqual(await call({ ...placement, requestKey: crypto.randomUUID() }), child);
  assert.deepEqual(await call({ ...placement, requestKey: crypto.randomUUID(), parentCode: beta.code }),
    { ...child, duplicateSource: true });
  assert.deepEqual(await call({ ...placement, parentCode: undefined }), { ...child, duplicateSource: true });
  for (const source of [alpha.code, beta.code, 'direct']) {
    const record = JSON.parse(new TextDecoder().decode(objects.get(
      'dottie-applications/v1/placements/' + child.applicationId + '/' + source,
    )));
    assert.equal(record.source, source);
    assert.equal(record.evaluationId, child.evaluationId);
  }
  await call({ ...placement, postingDigest: 'f'.repeat(64) }, 409);
  const secondChild = await call({ ...placement, requestKey: crypto.randomUUID(),
    postingDigest: 'b'.repeat(64), requisitionKey: 'b'.repeat(64) });
  assert.notEqual(secondChild.code, child.code);
  assert.equal((await read(child)).card.intro, null);
  assert.equal((await read(alpha)).card.intro.title, 'Evidence for Alpha Example');
  assert.equal((await read(beta)).card.intro.title, 'Evidence for Beta Example');
  // Exercise the production transport as well as the injected evaluation fixture.
  const rejected = await call({ ...reserve, requestKey: crypto.randomUUID(), fallback: 'c-k7m2' });
  const production = createWorker();
  const start = provider.mock.callCount();
  provider.mock.mockImplementation(async () => Response.json({
    status: 'incomplete', model: 'gpt-6-luna', usage: { input_tokens: 500, output_tokens: 50 },
  }));
  assert.equal((await production.fetch(generate(rejected), managedEnv)).status, 422);
  const failureReport = await production.fetch(new Request(prodEndpoint + '/' + rejected.evaluationId + '/owner-report',
    { headers: { Authorization: 'Bearer ' + prodToken } }), managedEnv);
  assert.equal(failureReport.status, 409);
  const failed = await failureReport.json();
  assert.equal(failed.usage.evaluation.inputTokens, 500);
  assert.equal(failed.usage.writing.totalTokens, 0);
  await production.fetch(generate(rejected), managedEnv);
  assert.equal(provider.mock.callCount(), start + 1);
  const sent = JSON.parse(provider.mock.calls[start].arguments[1].body);
  assert.equal(sent.model, 'gpt-6-luna');
  assert.equal(sent.max_output_tokens, 8192);
  const approved = await call({ ...reserve, requestKey: crypto.randomUUID() });
  const recoveryEnv = { ...managedEnv, DOTTIE_LOOKUP_RECOVERY: truthDigest + ':' + postingDigest };
  assert.equal((await production.fetch(generate(approved), recoveryEnv)).status, 422);
  assert.equal(provider.mock.callCount(), start + 2);
  assert.equal(JSON.parse(provider.mock.calls[start + 1].arguments[1].body).max_output_tokens, 12000);
  assert.equal((await production.fetch(generate(approved), recoveryEnv)).status, 409);
  assert.equal(provider.mock.callCount(), start + 2);
  assert.ok(JSON.parse(sent.input).canonicalTruths.length <= 3);
  const publicCard = (await read(alpha)).card;
  provider.mock.mockImplementation(async (url, options) => {
    assert.equal(url, alpha.liveUrl);
    assert.equal(options.headers, undefined);
    return new Response('<script type="application/json" id="portfolio-application-card" data-code="' +
      alpha.code + '">' + JSON.stringify(publicCard) + '</script>');
  });
  const verification = { action: 'verify', applicationId: alpha.applicationId, evaluationId: alpha.evaluationId,
    expectedRevision: 1, trackerUrl: alpha.liveUrl, websiteUrl: alpha.liveUrl };
  assert.match((await call(verification)).pdfSha256, /^[a-f0-9]{64}$/);
  await call({ ...verification, websiteUrl: beta.liveUrl }, 422);
  await call({ ...verification, evaluationId: beta.evaluationId }, 409);
  // Replay a previously stored, tagged artifact and confirm only the approved code gets a cached correction.
  const { applicationPdf } = await import('./dottie-application.ts');
  const savedKey = 'dottie-resumes/v1/prod/' + alpha.evaluationId + '/resume.pdf';
  const stored = await bucket.get(savedKey);
  const taggedPdf = await PDFDocument.load(await stored.arrayBuffer());
  const taggedAnnotation = taggedPdf.getPage(0).node.Annots().lookup(0, PDFDict);
  const tagged = alpha.liveUrl + '?utm_source=dottie&utm_medium=resume&utm_campaign=job-search';
  taggedAnnotation.lookup(PDFName.of('A'), PDFDict).set(PDFName.of('URI'), PDFString.of(tagged));
  const originalTaggedBytes = await taggedPdf.save();
  objects.set(savedKey, originalTaggedBytes);
  const legacyEvaluation = { ...alpha, liveUrl: tagged };
  assert.deepEqual(new Uint8Array(await (await applicationPdf(bucket, savedKey, legacyEvaluation, [beta.code])).arrayBuffer()),
    originalTaggedBytes);
  const repaired = await applicationPdf(bucket, savedKey, legacyEvaluation, [alpha.code]);
  const repairedPdf = await PDFDocument.load(await repaired.arrayBuffer());
  assert.equal(repairedPdf.getPage(0).node.Annots().lookup(0, PDFDict)
    .lookup(PDFName.of('A'), PDFDict).lookup(PDFName.of('URI'), PDFString).decodeText(), alpha.liveUrl);
  assert.deepEqual(objects.get(savedKey), originalTaggedBytes);
  assert.deepEqual(await (await applicationPdf(bucket, savedKey, legacyEvaluation, [alpha.code])).arrayBuffer(),
    await repaired.arrayBuffer());
  const revised = await call({ ...reserve, requestKey: crypto.randomUUID(), applicationId: alpha.applicationId });
  assert.notEqual(revised.evaluationId, alpha.evaluationId);
  assert.equal(revised.liveUrl, alpha.liveUrl);
  await publish(alpha, 1, card('Corrected Alpha Example'));
  assert.equal((await read(alpha)).card.intro.title, 'Evidence for Corrected Alpha Example');
  const reverted = await call({ action: 'rollback', applicationId: alpha.applicationId, expectedRevision: 2 });
  assert.equal(reverted.revision, 3);
  assert.equal(reverted.card.intro.title, 'Evidence for Alpha Example');
  assert.equal((await read(beta)).revision, 1);
});

function drawnText(page) {
  const streams = page.node.Contents();
  return streams.asArray().flatMap((ref) => {
    const contents = new TextDecoder().decode(decodePDFRawStream(page.doc.context.lookup(ref)).decode());
    return [...contents.matchAll(/<([A-F0-9]+)> Tj/g)].map((operator) =>
      Buffer.from(operator[1], 'hex').toString('latin1'));
  }).join(' ');
}

test('PDF keeps wrapped bullets and their role on the same page where possible', async () => {
  const roles = Array.from({ length: 5 }, (_, index) => ({
    title: 'Senior UX Engineer',
    employer: 'Fictional project team ' + index,
    dates: 'September 2023–Present',
    bullets: Array.from({ length: 5 }, (_, row) =>
      'START' + index + row + ' ' + 'Shipped accessible software for a fictional project. '.repeat(6)
      + 'END' + index + row),
  }));
  const pdf = await PDFDocument.load(await renderResumePdf({
    headline: 'Senior UX Engineer', summary: '', skills: [], roles,
  }, { source: 'dottie', resumeId: crypto.randomUUID() }));
  const pages = pdf.getPages().map(drawnText);
  assert.ok(pages.length > 1);
  for (const [index, role] of roles.entries()) {
    const page = pages.find((text) => text.includes(role.employer));
    for (const row of role.bullets.keys()) {
      assert.match(page, new RegExp('START' + index + row + ' .* END' + index + row));
    }
  }
});

test('private failure markers distinguish provider limits, timeouts and validation without payloads', async () => {
  const { resumeFailureMarker } = await import('./jd-harness.ts');
  const { EvaluationUnavailable } = await import('./jd-contract.ts');
  const e = new EvaluationUnavailable('provider_http', { httpStatus: 429, providerCode: 'insufficient_quota', requestId: 'omit' });
  assert.deepEqual(resumeFailureMarker('compose', e, 850), {failed: true, stage: 'compose', code: 'provider_http', elapsedMs: 850, httpStatus: 429, providerCode: 'insufficient_quota'});
  assert.equal(resumeFailureMarker('evaluate', new DOMException('secret','TimeoutError'), 4).code, 'provider_timeout');
  assert.equal(resumeFailureMarker('verify_resume', new EvaluationUnavailable('resume_coverage'), 2).code, 'resume_coverage');
  assert.deepEqual(resumeFailureMarker('context', new Error('D1 quota private'), 1), {failed:true, stage:'context', elapsedMs:1, code:'database_limit'});
  assert.equal(JSON.stringify(resumeFailureMarker('compose', new EvaluationUnavailable('secret text', {providerCode:'secret'}), 1)).includes('secret'), false);
});

test('local résumé assembly resolves verified matches and omits uncited and private assertions', async () => {
  const { assembleResumeFromRefs, renderResumePdf } = await import('./jd-resume.ts');
  const fact = (truthId, statement) => ({ truthId, statement, state: 'accepted', qualifications: [] });
  const supplied = [fact('evidence', 'Shipped a customer dashboard.'),
    fact('degree', 'Bachelor of Science in Computer Science.'),
    fact('other', 'Unrelated inventory.'), fact('gap', 'Production Rust not met.')];
  const resume = assembleResumeFromRefs(supplied, [
    { kind: 'professional_qualification', importance: 'required', outcome: 'MET',
      evidence: [{ truthId: 'evidence', relation: 'meets', quote: supplied[0].statement }] },
    { kind: 'professional_qualification', importance: 'required', outcome: 'NOT MET',
      evidence: [{ truthId: 'gap', relation: 'contradicts', quote: supplied[3].statement }] },
  ]);
  assert.deepEqual(resume.selectedEvidence, [supplied[0].statement]);
  assert.deepEqual(resume.education, [supplied[1].statement]);
  assert.doesNotMatch(JSON.stringify(resume), /Rust|Unrelated|truthId/);
});


test('the James résumé restores dated employment and current Angular without printing source notes', async () => {
  const { assembleResumeFromRefs, renderResumePdf } = await import('./jd-resume.ts');
  const fact = (truthId, statement) => ({ truthId, statement, state: 'accepted', qualifications: [] });
  const employment = [
    fact('current', 'James works on djamespoer.com as Owner & Principal, October 2026–Present, remotely in Port Charlotte, Florida.'),
    fact('past-a', 'James worked at EXL / LifePRO from October 2019 to April 2023; the canonical employer title was Engineer, while other wording describes the work.'),
    fact('past-b', 'James worked at TCC Software Solutions from May 2015 to June 2019; source title variants include Developer and UX Developer within that one employment period.'),
  ];
  const angular = fact('angular', 'James built djamespoer.com as a production Angular 22 application rather than a static template.');
  const requirements = [{ kind: 'professional_qualification', importance: 'required', outcome: 'MET',
    evidence: [{ truthId: 'angular', quote: angular.statement, relation: 'meets' }] }];
  const access = fact('508', 'James validated Section 508 keyboard access in a shipped form.');
  requirements.push({ ...requirements[0], requirement: 'Validate Section 508 compliance', evidence: [{ truthId: '508', quote: access.statement, relation: 'meets' }] });
  const positioning = fact('positioning', 'Professional headline: UX Engineer & Front-End Architect.');
  const resume = assembleResumeFromRefs([positioning, ...employment, angular, access], requirements,
    'Target: Senior Product Designer. Build Angular applications under Section 508.', true);
  assert.deepEqual(resume.roles.map(({ title }) => title), ['Owner & Principal', 'Engineer', 'Developer and UX Developer']);
  assert.deepEqual(resume.roles.map(({ dates }) => dates), ['October 2026–Present', 'October 2019 to April 2023', 'May 2015 to June 2019']);
  assert.deepEqual(resume.skills, ['Angular 22', 'Section 508']);
  assert.doesNotMatch(JSON.stringify(resume), /rather than|source title|canonical employer/i);
  const pdf = await PDFDocument.load(await renderResumePdf(resume, { source: 'dottie', resumeId: crypto.randomUUID() }));
  const text = pdf.getPages().map(drawnText).join(' ');
  assert.match(text, /Owner & Principal \x97 djamespoer\.com/);
  assert.doesNotMatch(text, /Product Owner/);
  assert.throws(() => assembleResumeFromRefs([angular], requirements, 'Angular', true));
});
