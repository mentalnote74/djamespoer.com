import type { IdentityDatabase } from './workspace-access.ts';
import { boundedBytes } from './evidence-validation.ts';
import { intakeJd, normalizeJd, JdIntakeError } from './jd-intake.ts';
import { openAiReasoner, openAiScreenshotReader, providerMetadata } from './jd-provider.ts';
import type { JdReasoner } from './jd-provider.ts';
import { validateEvaluation, EvaluationUnavailable, JD_POLICY } from './jd-contract.ts';
import type { EvaluationTruth } from './jd-contract.ts';
import { evaluationContext, canonicalInventoryDigest } from './jd-policy.ts';
import type { CompletenessConfiguration } from './jd-policy.ts';
import { evaluationCard, evaluationSummary } from './jd-summary.ts';
import { composeResume, validateResume, renderResumePdf, resumeFileName, RESUME_POLICY } from './jd-resume.ts';
import { PUBLIC_PREFIX } from './public-evaluation.ts';
import { withOwnerPositioning } from './owner-positioning.ts';
import { createPublicShare, findPublicShare, readSharedCard } from './public-shares.ts';
import {
  attemptIdentity,
  beginAttempt,
  claimAttempt,
  retainPublicContent,
  updateAttempt,
  publicEvent,
  readPublicContent,
  uuid,
} from './public-evaluation.ts';
import type { PublicEvaluationEnvironment } from './public-evaluation.ts';

export interface JdHarnessEnvironment
  extends CompletenessConfiguration, PublicEvaluationEnvironment {
  IDENTITY_DB: IdentityDatabase;
  TEST_REFERENCE_WORKSPACE?: string;
  OPENAI_API_KEY?: string;
  JD_EVALUATION_MODEL?: string;
  JD_HARNESS_ENABLED?: string;
  JD_HARNESS_LIMIT?: { limit(options: { key: string }): Promise<{ success: boolean }> };
  JD_TELEMETRY_LIMIT?: { limit(options: { key: string }): Promise<{ success: boolean }> };
  /** SCRUM-271: per-visitor limit on evaluate, jd-input and resume, checked before any write. */
  JD_CLIENT_LIMIT?: { limit(options: { key: string }): Promise<{ success: boolean }> };
  CF_VERSION_METADATA?: { id: string };
  TEST_UI?: { fetch(request: Request): Promise<Response> };
}
const root = '/test/thingamajob';
const protectedQaOrigin = 'https://api-test.djamespoer.com';

// Explicit allowlist: never serialize Error.message, request input or provider bodies.
function safeDetails(details: Record<string, string | number | null>) {
  const safe: Record<string, string | number | null> = {};
  for (const key of [
    'httpStatus',
    'inputTokens',
    'outputTokens',
    'canonicalTruthCount',
    'elapsedMs',
    'totalTokens',
    'cachedInputTokens',
    'reasoningTokens',
    'internal',
  ]) {
    const value = details[key];
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0) safe[key] = value;
  }
  for (const key of [
    'requestId',
    'responseId',
    'model',
    'providerCode',
    'status',
    'reason',
    'professionalInventory',
    'truthDigest',
    'workerVersion',
  ]) {
    const value = details[key];
    if (typeof value === 'string' && /^[a-z0-9_.-]{1,100}$/i.test(value)) safe[key] = value;
  }
  return safe;
}

/** Provider error codes that mean the account has no credit left, not that the request failed. */
const OUT_OF_CREDIT_CODES = new Set([
  'credit_balance_exhausted',
  'insufficient_quota',
  'billing_hard_limit_reached',
]);

async function failure(
  env: JdHarnessEnvironment,
  reference: string,
  stage: string,
  error: unknown,
  metadata: Record<string, string | number | null>,
) {
  const quota = /7500|exceeded.*(?:row.read|daily.*limit)|D1.*quota/i.test(
    error instanceof Error ? error.message : '',
  );
  // The AI provider account has run out of credit. Visitors get the out-of-credit
  // fallback (and a way to tip) instead of a support reference.
  const outOfCredit =
    error instanceof EvaluationUnavailable &&
    OUT_OF_CREDIT_CODES.has(String(error.details['providerCode'] ?? ''));
  const code =
    error instanceof EvaluationUnavailable && /^[a-z0-9_]{1,80}$/.test(error.code)
      ? error.code
      : error instanceof Error && error.name === 'TimeoutError'
        ? 'provider_timeout'
        : 'evaluation_failed';
  const details = safeDetails({
    ...metadata,
    ...(error instanceof EvaluationUnavailable ? error.details : {}),
  });
  if (!quota)
    try {
      await env.IDENTITY_DB.batch([
        env.IDENTITY_DB.prepare(
          'INSERT INTO thingamajob_jd_harness_diagnostics(reference_id,stage,code,policy_version,details_json) VALUES(?,?,?,?,?)',
        ).bind(reference, stage, code, JD_POLICY, JSON.stringify(details)),
      ]);
    } catch {
      // A diagnostic-store failure must not replace the safe original response.
      console.error('jd-harness-diagnostic-write-failed', reference);
    }
  console.error('jd-harness-failure', JSON.stringify({ reference, stage, code, ...details }));
  if (outOfCredit)
    return reply(503, {
      error:
        "Thingamajob has used up its AI budget for now, so it can't write a brief. Your job description is still here. Please try again later.",
      evaluationId: reference,
      unavailable: 'out_of_credit',
    });
  const problem = quota
    ? 'Evaluation is temporarily unavailable because the career-evidence database has reached its daily allowance. Please try again later.'
    : stage === 'canonical'
      ? 'The career evidence could not be loaded.'
      : stage === 'validation'
        ? 'The evaluation response could not be validated.'
        : code === 'provider_timeout'
          ? 'The evaluation service timed out.'
          : 'The evaluation did not complete.';
  return reply(503, {
    error:
      problem +
      ' Your input is retained. Share this support reference if the problem continues. No automatic retry was made. The Library of Truth was not changed.',
    evaluationId: reference,
  });
}
export function isJdHarness(request: Request, env: JdHarnessEnvironment) {
  const url = new URL(request.url);
  return (
    env.JD_HARNESS_ENABLED === 'true' &&
    url.origin === 'https://djamespoer.com' &&
    (url.pathname === root || url.pathname.startsWith(root + '/'))
  );
}
export function isProtectedQaHarness(request: Request, env: JdHarnessEnvironment) {
  const url = new URL(request.url);
  return env.JD_HARNESS_ENABLED === 'true' && url.origin === protectedQaOrigin &&
    (url.pathname === root || url.pathname.startsWith(root + '/'));
}

function reply(status: number, body: string | object, type = 'application/json') {
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': type + '; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy':
        "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
    },
  });
}
async function snapshot(env: JdHarnessEnvironment) {
  // Read only the existing canonical consumer view, fixed to the server-configured
  // reference owner. No raw archives, private-only/history, workspace IDs from clients,
  // fake signed identities, provisioning, or evaluation/LoT writes.
  const row = await env.IDENTITY_DB.prepare(
    `SELECT
    (SELECT json_group_array(json_object('truthId',t.proposal_id,'statement',t.statement,
      'state',t.state,'qualifications',json(coalesce((SELECT json_extract(c.value,'$.uncertainties')
      FROM thingamajob_extraction_runs r,json_each(r.document_json,'$.claims') c
      WHERE r.workspace_id=t.workspace_id AND r.run_id=t.run_id
      AND json_extract(c.value,'$.id')=t.candidate_id),'[]'))))
      FROM (SELECT * FROM thingamajob_canonical_truth WHERE workspace_id=w.workspace_id ORDER BY proposal_id) t) truths
    FROM thingamajob_workspaces w
    JOIN thingamajob_actors a ON a.actor_id=w.owner_actor_id
    JOIN thingamajob_memberships m ON m.workspace_id=w.workspace_id AND m.actor_id=a.actor_id
    WHERE w.workspace_id=? AND w.active=1 AND a.active=1 AND m.active=1`,
  )
    .bind(env.TEST_REFERENCE_WORKSPACE!)
    .first<{ truths: string }>();
  if (!row || !row.truths || row.truths.length > 500000) throw new EvaluationUnavailable();
  const truths = JSON.parse(row.truths) as EvaluationTruth[];
  if (
    !Array.isArray(truths) ||
    !truths.length ||
    truths.length > 2000 ||
    truths.some(
      (t) =>
        typeof t.truthId !== 'string' ||
        typeof t.statement !== 'string' ||
        !['source_established', 'accepted', 'corrected'].includes(t.state) ||
        !Array.isArray(t.qualifications),
    )
  )
    throw new EvaluationUnavailable();
  return truths;
}

/** Deliberately separate public harness entry; protected TEST endpoints remain unchanged. */
export async function jdHarness(
  request: Request,
  env: JdHarnessEnvironment,
  reasoner?: JdReasoner,
  protectedQa = false,
) {
  if (!(protectedQa ? isProtectedQaHarness(request, env) : isJdHarness(request, env))) return reply(404, { error: 'Not found' });
  const path = new URL(request.url).pathname;
  if (request.method === 'GET' && path.startsWith(root + '/brief/')) {
    return sharedBrief(request, env, path.slice((root + '/brief/').length), protectedQa);
  }
  if (request.method === 'GET') {
    if (protectedQa && path === root + '/version')
      return reply(200, { policyVersion: JD_POLICY, workerVersion: env.CF_VERSION_METADATA?.id ?? null, internal: true });
    const asset = path === root || path === root + '/' ? 'index.html' : path.slice(root.length + 1);
    if (
      !/^[a-zA-Z0-9_-]+\.(?:html|js|css)$/.test(asset) ||
      (asset.endsWith('.html') && asset !== 'index.html')
    )
      return reply(404, { error: 'Not found' });
    if (!env.TEST_UI) return reply(503, { error: 'Sandbox presentation unavailable.' });
    const url = new URL(request.url);
    url.pathname = '/sandbox/' + asset;
    url.search = '';
    const response = await env.TEST_UI.fetch(new Request(url, { method: 'GET' }));
    const headers = new Headers(response.headers);
    // Keep the sandbox payload intact; Cloudflare's injected beacon conflicts
    // with this deliberately self-only script policy.
    headers.set('Cache-Control', 'no-store, no-transform');
    headers.set('X-Robots-Tag', 'noindex, nofollow');
    headers.set('X-Content-Type-Options', 'nosniff');
    headers.set('Referrer-Policy', 'no-referrer');
    headers.set(
      'Content-Security-Policy',
      "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'",
    );
    return new Response(response.body, { status: response.status, headers });
  }
  if (
    path !== root + '/evaluate' &&
    path !== root + '/jd-input' &&
    path !== root + '/events' &&
    path !== root + '/share' &&
    path !== root + '/resume'
  )
    return reply(404, { error: 'Not found' });
  if (request.method !== 'POST') return reply(405, { error: 'Use POST.' });
  if (
    request.headers.get('Origin') !== (protectedQa ? protectedQaOrigin : 'https://djamespoer.com') ||
    (request.headers.has('Sec-Fetch-Site') &&
      request.headers.get('Sec-Fetch-Site') !== 'same-origin')
  )
    return reply(403, { error: 'Submit from the test page.' });
  // SCRUM-271: Origin is client-controlled, so every POST is limited per visitor IP before
  // any D1 or R2 write. JD_HARNESS_LIMIT stays a global provider-cost ceiling only.
  const telemetry = path === root + '/events';
  const visitorLimit = telemetry ? env.JD_TELEMETRY_LIMIT : env.JD_CLIENT_LIMIT;
  if (!visitorLimit) return reply(503, { error: 'The test evaluator is unavailable.' });
  const visitor = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  if (!(await visitorLimit.limit({ key: visitor })).success)
    return reply(429, {
      error: telemetry
        ? 'Telemetry rate limit.'
        : 'Too many requests. Wait a minute and try again.',
    });
  const identity = attemptIdentity(request);
  if (path === root + '/share') {
    if (!uuid(request.headers.get('Idempotency-Key')) || !identity.session)
      return reply(404, { error: 'Brief unavailable.' });
    try {
      const url = await createPublicShare(env, identity, protectedQa);
      return url ? reply(200, { url }) : reply(404, { error: 'Brief unavailable.' });
    } catch {
      return reply(503, { error: 'Brief unavailable.' });
    }
  }
  const reference = 'jd-' + identity.id;
  const started = Date.now();
  let stage = 'configuration';
  let metadata: Record<string, string | number | null> = {};
  let ownsAttempt = false;
  const rejected = async (status: number, error: string, code: string) => {
    await updateAttempt(env, identity.id, 'rejected', stage, {}, code);
    await publicEvent(env, identity, 'evaluation_failed', identity.method);
    return reply(status, { error, evaluationId: reference });
  };
  try {
    if (path === root + '/events') {
      if (
        !uuid(request.headers.get('Idempotency-Key')) ||
        !uuid(request.headers.get('X-TAMJ-Session'))
      )
        return reply(400, { error: 'Invalid event identity.' });
      const value = JSON.parse(new TextDecoder().decode(await boundedBytes(request.body, 300)));
      if (
        !value ||
        Object.keys(value).sort().join(',') !== 'context,event' ||
        typeof value.event !== 'string' ||
        typeof value.context !== 'string' ||
        ['evaluation_submitted', 'evaluation_completed', 'evaluation_failed'].includes(
          value.event,
        ) ||
        !(await publicEvent(env, identity, value.event, value.context))
      )
        return reply(400, { error: 'Invalid event.' });
      return reply(200, { accepted: true });
    }
    if (path === root + '/resume') return await tailoredResume(env, identity);
    const state = await beginAttempt(env, identity);
    if (!['preparing', 'prepared'].includes(state))
      return reply(409, {
        error:
          'This attempt was already processed. Review the existing result or submit a new attempt.',
      });
    // A prepared request is only continued by /evaluate, never re-extracted or re-spent.
    if (state === 'prepared' && path === root + '/jd-input')
      return reply(409, { error: 'This input was already prepared. Submit a new attempt.' });
    ownsAttempt = true;
    metadata = safeDetails({
      workerVersion: env.CF_VERSION_METADATA?.id ?? null,
      // SCRUM-282: QA browsers carry the INTERNAL marker, so owner review can tag their runs.
      internal: protectedQa || request.headers.get('X-TAMJ-Internal') === '1' ? 1 : 0,
    });
    await updateAttempt(env, identity.id, state, stage, metadata);
    await publicEvent(env, identity, 'evaluation_submitted', identity.method);
    if (
      !env.TEST_REFERENCE_WORKSPACE ||
      !env.JD_HARNESS_LIMIT ||
      !env.PUBLIC_EVALUATIONS?.put ||
      (!reasoner && (!env.OPENAI_API_KEY || !env.JD_EVALUATION_MODEL))
    )
      throw new EvaluationUnavailable('configuration');
    stage = 'input';
    if (path === root + '/jd-input') {
      const prepared = await intakeJd(
        request,
        undefined,
        undefined,
        (source) => retainPublicContent(env, identity.id, 'submitted', source),
        // Screenshots spend provider tokens, so they get their own share of the harness limit.
        env.OPENAI_API_KEY && env.JD_EVALUATION_MODEL
          ? async (images) => {
              if (!(await env.JD_HARNESS_LIMIT!.limit({ key: 'temporary-jd-screenshots' })).success)
                throw new JdIntakeError(
                  'Screenshot reading is busy. Wait a minute and try again, or paste the text.',
                  429,
                );
              return openAiScreenshotReader(env.OPENAI_API_KEY!, env.JD_EVALUATION_MODEL!)(images);
            }
          : undefined,
      );
      await retainPublicContent(env, identity.id, 'input', {
        jobDescription: prepared.jobDescription,
      });
      await updateAttempt(env, identity.id, 'prepared', stage);
      return reply(200, prepared);
    }
    if (!request.headers.get('Content-Type')?.startsWith('application/json'))
      return await rejected(400, 'Paste a job description.', 'input_type');
    let value: unknown;
    try {
      value = JSON.parse(
        new TextDecoder('utf-8', { fatal: true }).decode(await boundedBytes(request.body, 100000)),
      );
    } catch {
      return await rejected(
        400,
        'The job description could not be read or is too large.',
        'input_size',
      );
    }
    if (
      !value ||
      typeof value !== 'object' ||
      Array.isArray(value) ||
      Object.keys(value).join(',') !== 'jobDescription' ||
      typeof (value as { jobDescription?: unknown }).jobDescription !== 'string'
    )
      return await rejected(400, 'Paste a job description.', 'input_shape');
    const jd = normalizeJd((value as { jobDescription: string }).jobDescription).jobDescription;
    if (!(await claimAttempt(env, identity.id))) {
      ownsAttempt = false;
      return reply(409, {
        error: 'This attempt is already being processed. No automatic retry was made.',
      });
    }
    // Store exactly what is evaluated, including direct/legacy API submissions.
    // Intake already owns input.json for the current two-step client flow.
    if (state !== 'prepared')
      await retainPublicContent(env, identity.id, 'input', { jobDescription: jd });
    await retainPublicContent(env, identity.id, 'evaluated', { jobDescription: jd });
    if (!(await env.JD_HARNESS_LIMIT.limit({ key: 'temporary-jd-harness' })).success)
      return await rejected(
        429,
        'The test evaluator is busy. Wait a minute and try again.',
        'rate_limit',
      );
    stage = 'canonical';
    await updateAttempt(env, identity.id, 'evaluating', stage);
    const truths = await snapshot(env);
    const context = await evaluationContext(env.TEST_REFERENCE_WORKSPACE!, truths, env);
    metadata = {
      ...metadata,
      canonicalTruthCount: truths.length,
      professionalInventory: context.professionalInventory,
      truthDigest:
        context.professionalInventory === 'complete'
          ? env.JD_COMPLETE_CORPUS_DIGEST!
          : await canonicalInventoryDigest(truths),
    };
    stage = 'provider';
    await updateAttempt(env, identity.id, 'evaluating', stage, metadata);
    const evaluationTruths = withOwnerPositioning(truths);
    const raw = await (
      reasoner ?? openAiReasoner(env.OPENAI_API_KEY!, env.JD_EVALUATION_MODEL!)
    ).evaluate(jd, evaluationTruths, context, async (usage, body) => {
      metadata = { ...metadata, ...safeDetails(usage) };
      let failed = false;
      try {
        await updateAttempt(env, identity.id, 'evaluating', 'provider_response', metadata);
      } catch {
        failed = true;
      }
      // Attempt both stores: a D1 allowance failure must not discard a paid R2 response.
      try {
        await retainPublicContent(env, identity.id, 'provider', { metadata, response: body });
      } catch {
        failed = true;
      }
      if (failed) throw new EvaluationUnavailable('audit_store', safeDetails(metadata));
    });
    metadata = { ...metadata, ...providerMetadata(raw) };
    stage = 'validation';
    await updateAttempt(env, identity.id, 'evaluating', stage, safeDetails(metadata));
    await retainPublicContent(env, identity.id, 'unvalidated', raw);
    const result = validateEvaluation(raw, jd, evaluationTruths, context);
    stage = 'canonical_recheck';
    if (JSON.stringify(await snapshot(env)) !== JSON.stringify(truths))
      return await rejected(
        409,
        'The Library of Truth changed during evaluation. Submit again.',
        'canonical_changed',
      );
    const evaluationId = identity.id;
    const detail = {
      evaluationId,
      evaluatedAt: new Date().toISOString(),
      state: 'complete',
      policyVersion: JD_POLICY,
      checked: result.checked,
      evaluationContext: context,
      canonicalTruthCount: truths.length,
      // SCRUM-282: owner review shows which posting each unmet row came from.
      jobTitle: result.jobTitle ?? '',
      company: result.company ?? '',
      requirements: result.requirements.map((r) => ({
        ...r,
        evidence: r.evidence.map((e) => ({
          ...e,
          ...evaluationTruths.find((t) => t.truthId === e.truthId)!,
        })),
      })),
    };
    const summary = evaluationSummary(result, context.professionalInventory === 'complete', true);
    stage = 'persistence';
    await retainPublicContent(env, identity.id, 'result', {
      ...detail,
      jobDescription: jd,
      summary,
    });
    await updateAttempt(env, identity.id, 'complete', 'complete', {
      ...safeDetails(metadata),
      elapsedMs: Date.now() - started,
    });
    await publicEvent(env, identity, 'evaluation_completed', identity.method);
    return reply(200, {
      evaluationId,
      evaluatedAt: detail.evaluatedAt,
      state: 'complete',
      policyVersion: JD_POLICY,
      summary,
      card: evaluationCard(result, evaluationTruths),
    });
  } catch (error) {
    if (path === root + '/events') return reply(503, { error: 'Telemetry unavailable.' });
    if (ownsAttempt)
      try {
        await updateAttempt(
          env,
          identity.id,
          'failed',
          stage,
          safeDetails({
            ...metadata,
            ...(error instanceof EvaluationUnavailable ? error.details : {}),
            elapsedMs: Date.now() - started,
          }),
          error instanceof EvaluationUnavailable
            ? error.code
            : error instanceof JdIntakeError
              ? 'intake_failed'
              : 'evaluation_failed',
        );
        await publicEvent(env, identity, 'evaluation_failed', identity.method);
      } catch {
        /* Do not expose input or recursively retry a failed telemetry store. */
      }
    if (error instanceof JdIntakeError) return reply(error.status, { error: error.message });
    return failure(env, reference, stage, error, { ...metadata, elapsedMs: Date.now() - started });
  }
}

async function sharedBrief(request: Request, env: JdHarnessEnvironment, suffix: string, protectedQa: boolean) {
  const visitor = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  try {
    if (!env.JD_TELEMETRY_LIMIT) return reply(503, { error: 'Brief unavailable.' });
    if (!(await env.JD_TELEMETRY_LIMIT.limit({ key: visitor })).success)
      return reply(429, { error: 'Too many requests. Wait a minute and try again.' });
    const [token, action, ...remaining] = suffix.split('/');
    if (remaining.length || (action !== undefined && action !== 'resume'))
      return reply(404, { error: 'Brief unavailable.' });
    const share = await findPublicShare(env, token, protectedQa);
    if (!share) return reply(404, { error: 'Brief unavailable.' });

    if (action === 'resume') {
      if (!env.JD_CLIENT_LIMIT) return reply(503, { error: 'The résumé builder is unavailable.' });
      if (!(await env.JD_CLIENT_LIMIT.limit({ key: visitor })).success)
        return reply(429, { error: 'Too many requests. Wait a minute and try again.' });
      return await renderTailoredResume(env, share.attempt_id);
    }

    const brief = await readSharedCard(env, share.attempt_id);
    if (!brief) return reply(404, { error: 'Brief unavailable.' });
    const resumeAvailable = Boolean(
      (env.OPENAI_API_KEY && env.JD_EVALUATION_MODEL && env.JD_HARNESS_LIMIT && env.PUBLIC_EVALUATIONS?.put) ||
      await env.PUBLIC_EVALUATIONS?.get?.(PUBLIC_PREFIX + share.attempt_id + '/resume.json'),
    );
    return reply(200, {
      ...brief,
      expiresAt: new Date(share.expires_at * 1000).toISOString(),
      resumeAvailable,
    });
  } catch {
    return reply(503, { error: 'Brief unavailable.' });
  }
}

/** SCRUM-194: tailored résumé PDF for a completed evaluation in the same session. */
async function tailoredResume(
  env: JdHarnessEnvironment,
  identity: ReturnType<typeof attemptIdentity>,
): Promise<Response> {
  if (!uuid(identity.id) || !identity.session)
    return reply(400, { error: 'Evaluate a job description first.' });
  const row = await env.IDENTITY_DB.prepare(
    `SELECT status FROM thingamajob_public_attempts
     WHERE attempt_id=? AND session_id=? AND expires_at>unixepoch()`,
  )
    .bind(identity.id, identity.session)
    .first<{ status: string }>();
  if (row?.status !== 'complete') return reply(409, { error: 'Evaluate a job description first.' });
  return renderTailoredResume(env, identity.id, identity);
}

async function renderTailoredResume(
  env: JdHarnessEnvironment,
  attemptId: string,
  identity?: ReturnType<typeof attemptIdentity>,
): Promise<Response> {
  const bucket = env.PUBLIC_EVALUATIONS;
  if (!bucket?.get) throw new EvaluationUnavailable('configuration');
  const store = async (part: string, value: unknown) => {
    await bucket.put!(
      PUBLIC_PREFIX + attemptId + '/' + part + '.json',
      new TextEncoder().encode(JSON.stringify(value)),
      { onlyIf: { etagDoesNotMatch: '*' } },
    );
  };
  let resume = await readPublicContent<ReturnType<typeof validateResume>>(env, attemptId, 'resume');
  if (!resume) {
    if (!bucket.put || !env.OPENAI_API_KEY || !env.JD_EVALUATION_MODEL || !env.JD_HARNESS_LIMIT)
      throw new EvaluationUnavailable('configuration');
    if (!(await env.JD_HARNESS_LIMIT.limit({ key: 'temporary-jd-harness' })).success)
      return reply(429, { error: 'The résumé builder is busy. Wait a minute and try again.' });
    const evaluated = await readPublicContent<{ jobDescription: unknown }>(env, attemptId, 'evaluated');
    if (typeof evaluated?.jobDescription !== 'string')
      return reply(409, { error: 'Evaluate a job description first.' });
    const truths = withOwnerPositioning(await snapshot(env));
    const raw = await composeResume(
      env.OPENAI_API_KEY,
      env.JD_EVALUATION_MODEL,
      evaluated.jobDescription,
      truths,
      async (metadata, body) => {
        await updateAttempt(env, attemptId, 'complete', 'resume_provider', {
          resume: safeDetails(metadata),
        });
        await store('resume-provider', { metadata, response: body });
      },
    );
    resume = validateResume(raw, truths);
    await store('resume', { policy: RESUME_POLICY, ...resume });
  }
  if (identity) await publicEvent(env, identity, 'resume_generated', 'pdf');
  const pdf = await renderResumePdf(resume);
  return new Response(new Blob([pdf as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'attachment; filename="' + resumeFileName(resume.headline) + '"',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex, nofollow',
      'Referrer-Policy': 'no-referrer',
    },
  });
}
