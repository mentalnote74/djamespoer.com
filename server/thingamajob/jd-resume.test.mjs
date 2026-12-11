import test from 'node:test';
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFString, decodePDFRawStream } from 'pdf-lib';
import assert from 'node:assert/strict';
import { validateResume, renderResumePdf, resumeFileName } from './jd-resume.ts';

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
  const evaluate = t.mock.fn(async () => ({ requirements: [...requirements, unmet] }));
  const { fetch } = createWorker(undefined, { evaluate });
  const token = 'a'.repeat(43);
  const limits = { limit: async () => ({ success: true }) };
  const notes = [{ note: 'FICTIONAL OWNER ONLY NOTE', rule: 'shipped_evidence' }];
  const prepare = t.mock.fn((sql) => ({
    bind: () => ({
      first: async () => sql.includes('claim.statement,')
        ? { result: JSON.stringify(notes) }
        : { truths: JSON.stringify([...facts, {
          truthId: 'rust-gap', statement: 'No production Rust delivery', state: 'accepted', qualifications: [],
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
    DOTTIE_DATA_MODE: 'PROD',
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

  const sync = (base, selectedEnv = prodEnv) => fetch(new Request(prodEndpoint + '/health', {
    headers: { Authorization: 'Bearer ' + prodToken, 'X-Thingamajob-Sync-From': base },
  }), selectedEnv);
  const first = await (await sync('initial')).json();
  const { canonicalInventoryDigest } = await import('./jd-policy.ts');
  assert.equal(first.truthDigest, await canonicalInventoryDigest(first.sync.facts));
  assert.deepEqual((await (await sync(first.truthDigest)).json()).sync, { kind: 'unchanged' });
  assert.equal((await sync('f'.repeat(64))).status, 409);
  const next = first.sync.facts.slice(1);
  next[0] = { ...next[0], statement: next[0].statement + ' Updated.' };
  const updatedEnv = { ...prodEnv, IDENTITY_DB: { prepare: () => ({
    bind: () => ({ first: async () => ({ truths: JSON.stringify(next) }) }),
  }) } };
  const delta = await (await sync(first.truthDigest, updatedEnv)).json();
  assert.equal(delta.sync.kind, 'delta');
  assert.deepEqual(delta.sync.removed, [first.sync.facts[0].truthId]);
  assert.deepEqual(delta.sync.upserts, [next[0]]);
  const restored = new Map(first.sync.facts.map((fact) => [fact.truthId, fact]));
  for (const id of delta.sync.removed) restored.delete(id);
  for (const fact of delta.sync.upserts) restored.set(fact.truthId, fact);
  assert.equal(await canonicalInventoryDigest([...restored.values()]), delta.truthDigest);
  prepare.mock.resetCalls();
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
  assert.equal(report.usage.writing.model, 'local');
  assert.equal(report.usage.writing.outputTokens, 0);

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

  const requestPath = [...objects.keys()].find((key) => key.endsWith('/request.json'));
  objects.set(requestPath, new TextEncoder().encode(JSON.stringify({ workspaceId: 'workspace-one', createdAt: Date.now() - 8 * 86_400_000 })));
  assert.equal((await fetch(feedback({ feedbackId: crypto.randomUUID() }), env)).status, 410);
  assert.equal(prepare.mock.callCount(), 2);
  assert.equal(evaluate.mock.callCount(), 1);
  assert.equal(provider.mock.callCount(), 0);

  const failedId = crypto.randomUUID();
  const paidUsage = { model: 'fixture', inputTokens: 1200, outputTokens: 100 };
  evaluate.mock.mockImplementationOnce(async (_jd, _truths, _context, audit) => {
    await audit(paidUsage);
    throw new Error('Fixture failure after a metered evaluation response');
  });
  const original = request();
  const failedHeaders = new Headers(original.headers);
  failedHeaders.set('Idempotency-Key', failedId);
  assert.equal((await fetch(new Request(original, { headers: failedHeaders }), env)).status, 422);
  const failedReport = await fetch(new Request(endpoint + '/' + failedId + '/owner-report', {
    headers: { Authorization: 'Bearer ' + token },
  }), env);
  assert.equal(failedReport.status, 409);
  const receipt = await failedReport.json();
  assert.equal(receipt.status, 'failed');
  assert.deepEqual(receipt.usage.evaluation, paidUsage);
  assert.equal(receipt.usage.writing.inputTokens, 0);
  assert.equal(provider.mock.callCount(), 0);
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


test('local résumé assembly resolves verified matches and omits uncited and private assertions', async () => {
  const { assembleResumeFromRefs } = await import('./jd-resume.ts');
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
