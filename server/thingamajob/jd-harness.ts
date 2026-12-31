import { activeGuidance, type NightlyConfig } from './nightly-guidance.ts';
import { agentProposalInput, parseAgentLoTProposals } from './agent-lot-proposals.ts';
import type { AgentLoTProposal } from './agent-lot-proposals.ts';
import { createDottieProposal, AssertionInputError, ReviewConflict } from './assertion-service.ts';
import { AccessDenied } from './access-identity.ts';
import type { IdentityDatabase } from './workspace-access.ts';
import { boundedBytes } from './evidence-validation.ts';
import { intakeJd, intakeTeamJd, teamPosting, normalizeJd, JdIntakeError } from './jd-intake.ts';
import { openAiReasoner, openAiScreenshotReader, providerMetadata } from './jd-provider.ts';
import type { JdReasoner } from './jd-provider.ts';
import { requiredPostingLines, validateEvaluation, EvaluationUnavailable, JD_POLICY } from './jd-contract.ts';
import type { EvaluatedRequirement, EvaluationTruth } from './jd-contract.ts';
import { incompleteInventory, evaluationContext, canonicalInventoryDigest } from './jd-policy.ts';
import type { CompletenessConfiguration } from './jd-policy.ts';
import { evaluationCard, evaluationSummary } from './jd-summary.ts';
import { evaluateWithLotLookup } from './jd-lot-lookup.ts';
import { approvedLookup } from './jd-coverage.ts';
import { assembleResumeFromRefs, composeResume, resumeEvidence, validateResume, renderResumePdf, resumeFileName, RESUME_POLICY } from './jd-resume.ts';
import type { ResumeSource, TailoredResume } from './jd-resume.ts';
import type { OriginalBucket } from './original-storage.ts';
import { applicationAction, applicationLink, applicationPdf, reserveApplication, reservedEvaluation } from './dottie-application.ts';
import type { ApplicationEvaluation, ApplicationRegistry } from './dottie-application.ts';
import { PUBLIC_PREFIX } from './public-evaluation.ts';
import { assessmentDraft, reviewedGuidance } from './assessment-guidance.ts';
import { evaluatorGuidance, privateEvaluatorNotes } from './private-evaluator-guidance.ts';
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
  extends NightlyConfig, CompletenessConfiguration, PublicEvaluationEnvironment {
  IDENTITY_DB: IdentityDatabase;
  TEST_REFERENCE_WORKSPACE?: string;
  OPENAI_API_KEY?: string;
  THINGAMAJOB_DOTTIE_TOKEN?: string;
  THINGAMAJOB_DOTTIE_PROD_TOKEN?: string;
  THINGAMAJOB_GROK_SHA256?: string;
  // Whoever sits in the Hunt chair may submit job descriptions to the Prep
  // intake, nothing else.
  THINGAMAJOB_HUNT_SHA256?: string;
  // The Prep chair's wake-up webhook (today Grok Bot's). A finished report
  // that Hunt submitted wakes Prep here.
  PREP_WAKE_URL?: string;
  PREP_WAKE_KEY?: string;
  DOTTIE_DATA_MODE?: 'TEST' | 'PROD';
  DOTTIE_LOOKUP_RECOVERY?: string;
  DOTTIE_REQUIRED_LINES?: string;
  DOTTIE_CLEAN_LINK_REPAIR_CODES?: string;
  DOTTIE_PROD_ORIGIN?: string;
  TEAM_GENERATION_OVERRIDE?: string;
  DOTTIE_LOT_PROPOSER_ACTOR?: string;
  DOTTIE_RESUMES?: OriginalBucket;
  HOMEPAGE_APPLICATIONS?: ApplicationRegistry;
  DOTTIE_EVALUATION_MODE?: string;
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
    'cachedInputTokens', 'cacheWriteTokens', 'cacheWrite30mTokens', 'cacheWrite12hTokens',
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
export async function snapshot(env: JdHarnessEnvironment) {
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
) {
  if (!isJdHarness(request, env)) return reply(404, { error: 'Not found' });
  const path = new URL(request.url).pathname;
  if (request.method === 'GET' && path.startsWith(root + '/brief/')) {
    return sharedBrief(request, env, path.slice((root + '/brief/').length));
  }
  if (request.method === 'GET') {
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
    request.headers.get('Origin') !== 'https://djamespoer.com' ||
    (request.headers.has('Sec-Fetch-Site') &&
      request.headers.get('Sec-Fetch-Site') !== 'same-origin')
  )
    return reply(403, { error: 'Submit from the test page.' });
  // SCRUM-271: Origin is client-controlled, so every POST is limited per visitor IP before
  // any D1 or R2 write. JD_HARNESS_LIMIT caps public provider calls.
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
      const url = await createPublicShare(env, identity);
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
      internal: request.headers.get('X-TAMJ-Internal') === '1' ? 1 : 0,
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
    const guidance = await evaluatorGuidance(env.IDENTITY_DB, env, env.TEST_REFERENCE_WORKSPACE!);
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
    }, guidance);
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

async function sharedBrief(request: Request, env: JdHarnessEnvironment, suffix: string) {
  const visitor = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  try {
    if (!env.JD_TELEMETRY_LIMIT) return reply(503, { error: 'Brief unavailable.' });
    if (!(await env.JD_TELEMETRY_LIMIT.limit({ key: visitor })).success)
      return reply(429, { error: 'Too many requests. Wait a minute and try again.' });
    const [token, action, ...remaining] = suffix.split('/');
    if (remaining.length || (action !== undefined && action !== 'resume'))
      return reply(404, { error: 'Brief unavailable.' });
    const share = await findPublicShare(env, token);
    if (!share) return reply(404, { error: 'Brief unavailable.' });

    if (action === 'resume') {
      if (!env.JD_CLIENT_LIMIT) return reply(503, { error: 'The résumé builder is unavailable.' });
      if (!(await env.JD_CLIENT_LIMIT.limit({ key: visitor })).success)
        return reply(429, { error: 'Too many requests. Wait a minute and try again.' });
      return await renderTailoredResume(env, share.attempt_id, 'shared-brief');
    }

    const brief = await readSharedCard(env, share.attempt_id);
    if (!brief) return reply(404, { error: 'Brief unavailable.' });
    const resumeAvailable = Boolean(
      (env.OPENAI_API_KEY && env.JD_EVALUATION_MODEL && env.JD_HARNESS_LIMIT && env.PUBLIC_EVALUATIONS?.put) ||
      await env.PUBLIC_EVALUATIONS?.get?.(PUBLIC_PREFIX + share.attempt_id + '/resume-v2.json'),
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

const grokPath = '/api/thingamajob/prod/v1/resumes/grok/reports';

// The scout can initiate one managed report, never select an existing application
// or forward a URL, headers, response body or credentials into another operation.
async function grokReport(request: Request, env: JdHarnessEnvironment, reasoner?: JdReasoner): Promise<Response> {
  const { origin, search, pathname } = new URL(request.url);
  const expected = env.THINGAMAJOB_GROK_SHA256;
  if (env.DOTTIE_DATA_MODE !== 'PROD' || origin !== env.DOTTIE_PROD_ORIGIN ||
      !expected || !/^[a-f0-9]{64}$/.test(expected)) return reply(404, { error: 'Unavailable' });
  if (pathname === grokPath && request.method !== 'POST') return reply(405, { error: 'POST only' });
  const supplied = /^Bearer ([a-f0-9]{64})$/i.exec(request.headers.get('Authorization') ?? '')?.[1];
  if (!supplied || supplied === env.THINGAMAJOB_DOTTIE_PROD_TOKEN) return unauthorizedBot();
  const digest = await tokenDigest(supplied);
  // The intake route and its "grok" names predate chairs: it is the Prep chair's.
  const submitter = matchesDigest(digest, expected) ? 'prep'
    : matchesDigest(digest, env.THINGAMAJOB_HUNT_SHA256) ? 'hunt' : null;
  if (!submitter) return unauthorizedBot();
  if (pathname !== grokPath) {
    // Hunt submits only; reading reports back stays Prep's.
    if (submitter !== 'prep') return unauthorizedBot();
    return grokReadBack(request, env, reasoner, pathname.slice(grokPath.length + 1));
  }
  const key = request.headers.get('Idempotency-Key');
  if (!uuid(key) || search || request.headers.get('Content-Type')?.split(';')[0].trim() !== 'application/json')
    return reply(400, { error: 'Use JSON and a stable UUID v4 Idempotency-Key.' });
  let text: string;
  let canonicalText: string;
  try {
    const body = decode((await boundedBytes(request.body, 420000)).slice().buffer);
    if (!body || typeof body.text !== 'string' || Object.keys(body).length !== 1) throw new Error();
    text = body.text;
    canonicalText = teamPosting(text).canonicalText;
  } catch {
    return reply(400, { error: 'Supply only the full job description in text.' });
  }

  const bucket = env.DOTTIE_RESUMES;
  const registry = env.HOMEPAGE_APPLICATIONS;
  const credential = env.THINGAMAJOB_DOTTIE_PROD_TOKEN;
  const unavailable = () => reply(503, { error: 'Retry only with the same request key and posting.' });
  if (!bucket || !registry || !credential || !env.TEST_REFERENCE_WORKSPACE || !env.JD_CLIENT_LIMIT)
    return unavailable();
  try {
    if (!(await env.JD_CLIENT_LIMIT.limit({ key: 'resume-api:grok' })).success)
      return reply(429, { error: 'Wait before retrying the same request.' });
    const postingDigest = await canonicalInventoryDigestForPosting(canonicalText);
    const root = 'grok-intake/v1/' + env.TEST_REFERENCE_WORKSPACE + '/';
    const keyPath = root + 'keys/' + key.toLowerCase();
    await bucket.put(keyPath, encode({ postingDigest }), createOnly);
    const assigned = await bucket.get(keyPath);
    if (!assigned) return unavailable();
    if (decode(await assigned.arrayBuffer()).postingDigest !== postingDigest)
      return reply(409, { error: 'Request key already assigned.' });

    // A new client key for identical text must not buy a second evaluation.
    const index = root + 'postings/' + postingDigest;
    let record = await bucket.get(index);
    if (!record) {
      await bucket.put(index, encode({ requestKey: crypto.randomUUID() }), createOnly);
      record = await bucket.get(index);
    }
    if (!record) return unavailable();
    const { requestKey } = decode(await record.arrayBuffer());
    const receipt = index + '/receipt';
    const prior = await bucket.get(receipt);
    if (prior) {
      const evaluationId = decode(await prior.arrayBuffer()).evaluationId;
      await bucket.put(root + 'evaluations/' + evaluationId, encode({ postingDigest }), createOnly);
      return reply(202, { evaluationId });
    }
    const truthDigest = await canonicalInventoryDigest(await snapshot(env));
    const { evaluationId } = await reserveApplication(bucket, registry, {
      requestKey, fallback: null, postingDigest, truthDigest,
    });
    const prefix = dottiePrefix + 'prod/' + evaluationId + '/';
    if (!(await bucket.get(prefix + 'request.json'))) {
      const internal = new Request(origin + dottieProdPath, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + credential,
          'Idempotency-Key': evaluationId,
          'X-Thingamajob-Managed-Application': '1',
          'X-Thingamajob-Truth-Digest': truthDigest,
        },
        body: JSON.stringify({ method: 'text', text }),
      });
      const response = await botResume(internal, env, reasoner);
      await response.body?.cancel();
      if (!(await bucket.get(prefix + 'request.json'))) {
        if (response.status === 429) return reply(429, { error: 'Builder busy. Retry the same request.' });
        return unavailable();
      }
    }
    // Only the opaque ID crosses the boundary. Dottie checks readiness and
    // recovers a saved checkpoint if delivery was interrupted.
    await bucket.put(receipt, encode({ evaluationId }), createOnly);
    // Marks the evaluation as Grok's own, so Grok may read it back for Prep QA.
    await bucket.put(root + 'evaluations/' + evaluationId, encode({ postingDigest }), createOnly);
    // A finished report that Hunt submitted wakes Prep directly, so Prep
    // spends nothing on Slack or on fetching the posting.
    const finished = !!(await bucket.get(prefix + 'resume.json'));
    const prepWoken = submitter === 'hunt' && finished && await wakePrep(env, origin, evaluationId);
    return reply(202, { evaluationId, ...(submitter === 'hunt' && { prepWoken }) });
  } catch {
    return unavailable();
  }
}

function matchesDigest(digest: Uint8Array, expected: string | undefined): boolean {
  if (!expected || !/^[a-f0-9]{64}$/.test(expected)) return false;
  let diff = 0;
  for (let i = 0; i < digest.length; i++)
    diff |= digest[i] ^ parseInt(expected.slice(i * 2, i * 2 + 2), 16);
  return diff === 0;
}

// Calls the Prep chair's webhook with only the evaluation ID and where to read
// it. A failed wake never fails the submission; Hunt's handoff names the ID.
async function wakePrep(env: JdHarnessEnvironment, origin: string, evaluationId: string): Promise<boolean> {
  if (!env.PREP_WAKE_URL || !env.PREP_WAKE_KEY) return false;
  const reports = origin + grokPath;
  try {
    const response = await fetch(env.PREP_WAKE_URL.trim(), {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + env.PREP_WAKE_KEY.trim(), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source: 'thingamajob',
        chair: 'Prep',
        reason: 'report-ready',
        evaluationId,
        pdf: reports + '/' + evaluationId,
        ownerReport: reports + '/' + evaluationId + '/owner-report',
        lot: reports + '/lot',
        instruction: 'Hunt submitted this job and its Thingamajob report is ready. Read back the owner report and PDF '
          + 'with your Thingamajob credentials, check them against the LoT snapshot, and build the packet. '
          + 'Do not fetch the job posting; the owner report holds the full job description.',
      }),
    });
    await response.body?.cancel();
    return response.ok;
  } catch {
    return false;
  }
}

// The exact canonical Library of Truth snapshot the evaluator uses, with the
// same digest stamped on every report, plus the private steering notes.
// For James's own agents only (Grok, Dottie). Private material is marked and
// must never be disclosed publicly.
async function lotSnapshot(env: JdHarnessEnvironment): Promise<Response> {
  if (!env.TEST_REFERENCE_WORKSPACE) return reply(503, { error: 'Retry later.' });
  try {
    const facts = await snapshot(env);
    const privateNotes = await privateEvaluatorNotes(env.IDENTITY_DB, env, env.TEST_REFERENCE_WORKSPACE);
    return reply(200, {
      truthDigest: await canonicalInventoryDigest(facts),
      factCount: facts.length,
      disclosure: 'Internal use by James\'s agents only. privateEvaluatorNotes are private steering: use them to guide work, never disclose them publicly or quote them in applications.',
      facts,
      privateEvaluatorNotes: privateNotes,
    });
  } catch {
    return reply(503, { error: 'Retry later.' });
  }
}

// Grok reads back only evaluations Grok started: GET {id} for the PDF and
// GET {id}/owner-report for the private report. Reuses Dottie's read path
// server-side; Dottie's credential never leaves the Worker.
async function grokReadBack(request: Request, env: JdHarnessEnvironment, reasoner: JdReasoner | undefined, rest: string): Promise<Response> {
  if (rest === 'lot') {
    if (request.method !== 'GET') return reply(405, { error: 'Use GET.' });
    return lotSnapshot(env);
  }
  const [evaluationId, action, ...extra] = rest.split('/');
  if (!uuid(evaluationId) || extra.length || (action !== undefined && action !== 'owner-report'))
    return reply(404, { error: 'Not found' });
  if (request.method !== 'GET') return reply(405, { error: 'Use GET.' });
  const bucket = env.DOTTIE_RESUMES;
  const credential = env.THINGAMAJOB_DOTTIE_PROD_TOKEN;
  if (!bucket || !credential || !env.TEST_REFERENCE_WORKSPACE)
    return reply(503, { error: 'Retry later.' });
  const id = evaluationId.toLowerCase();
  const own = await bucket.get('grok-intake/v1/' + env.TEST_REFERENCE_WORKSPACE + '/evaluations/' + id);
  if (!own) return reply(404, { error: 'No result for this evaluation ID.' });
  const { origin } = new URL(request.url);
  const internal = new Request(origin + dottieProdPath + '/' + id + (action ? '/' + action : ''), {
    method: 'GET',
    headers: { Authorization: 'Bearer ' + credential },
  });
  return botResume(internal, env, reasoner);
}

const dottieTestPath = '/api/thingamajob/test/v1/resumes';
const dottieProdPath = '/api/thingamajob/prod/v1/resumes';
type DottieDataMode = 'TEST' | 'PROD';
const matchesDottiePath = (pathname: string, root: string) =>
  pathname === root || pathname.startsWith(root + '/');
const dottiePrefix = 'dottie-resumes/v1/';
const dottieRetentionMs = 7 * 24 * 60 * 60 * 1000;
const dottiePendingMs = 10 * 60 * 1000;

// Persist only structured failure categories in the private marker. Never include
// posting text, error messages, candidate evidence or raw provider responses.
function countDiagnostic(stage: unknown, code: unknown, count: unknown) {
  return stage === 'verify_evaluation' && code === 'requirement_count' &&
    typeof count === 'number' && Number.isSafeInteger(count) && count >= 0 && count <= 0xffffffff
    ? { rejectedRequirementCount: count } : {};
}

export function resumeFailureMarker(stage: 'context' | 'evaluate' | 'verify_evaluation' | 'compose' | 'verify_resume' | 'report', error: unknown, elapsedMs: number) {
  const known = error instanceof EvaluationUnavailable ? error : undefined;
  const code = known && /^[a-z0-9_]{1,80}$/.test(known.code) ? known.code
    : error instanceof Error && error.name === 'TimeoutError' ? 'provider_timeout'
    : error instanceof Error && /7500|exceeded.*(?:row.read|daily.*limit)|D1.*quota/i.test(error.message) ? 'database_limit'
    : 'generation_failed';
  const { httpStatus, providerCode } = known?.details ?? {};
  return {
    failed: true, stage, code, elapsedMs,
    ...countDiagnostic(stage, code, known?.details.rejectedRequirementCount),
    ...(typeof httpStatus === 'number' && Number.isInteger(httpStatus) && httpStatus >= 400 && httpStatus <= 599 ? { httpStatus } : {}),
    ...(typeof providerCode === 'string' && /^(credit_balance_exhausted|insufficient_quota|billing_hard_limit_reached|rate_limit_exceeded|invalid_api_key|model_not_found)$/.test(providerCode) ? { providerCode } : {}),
  };
}

export function isDottieResume(request: Request) {
  const { pathname } = new URL(request.url);
  return matchesDottiePath(pathname, grokPath) || matchesDottiePath(pathname, dottieTestPath) || matchesDottiePath(pathname, dottieProdPath);
}

type DottieRequest = {
  dataMode?: DottieDataMode;
  workspaceId?: string;
  campaignTag?: string;
  application?: ApplicationEvaluation;
  postingDigest?: string;
  createdAt: number;
};
type ResumeCheckpoint = DottieRequest & { resume: TailoredResume };
const encode = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));
const decode = (value: ArrayBuffer) => JSON.parse(new TextDecoder().decode(value));
const createOnly = { onlyIf: { etagDoesNotMatch: '*' } };

export async function botResume(request: Request, env: JdHarnessEnvironment, reasoner?: JdReasoner) {
  const { origin, pathname } = new URL(request.url);
  if (matchesDottiePath(pathname, grokPath)) return grokReport(request, env, reasoner);
  const prod = matchesDottiePath(pathname, dottieProdPath);
  const dataMode: DottieDataMode = prod ? 'PROD' : 'TEST';
  const dottiePath = prod ? dottieProdPath : dottieTestPath;
  const token = prod ? env.THINGAMAJOB_DOTTIE_PROD_TOKEN : env.THINGAMAJOB_DOTTIE_TOKEN;
  const productionEnabled = env.DOTTIE_DATA_MODE === 'PROD';
  const allowedOrigin = prod ? env.DOTTIE_PROD_ORIGIN : 'https://api-test.djamespoer.com';
  if (origin !== allowedOrigin || (prod ? !productionEnabled : env.JD_HARNESS_ENABLED !== 'true')
    || !token || !/^[A-Za-z0-9_-]{43,128}$/.test(token)) {
    return reply(404, { error: 'Not found' });
  }
  const generation = pathname === dottiePath;
  const health = prod && pathname === dottiePath + '/health';
  const publisher = prod && pathname === dottiePath + '/application';
  const [resumeId, action, ...extra] = pathname.slice(dottiePath.length + 1).split('/');
  const feedback = action === 'feedback' && !extra.length;
  const ownerReport = action === 'owner-report' && !extra.length;
  const lotRead = prod && pathname === dottiePath + '/lot';
  if (!generation && action !== undefined && !feedback && !ownerReport)
    return reply(404, { error: 'Not found' });
  const method = generation || feedback || publisher ? 'POST' : 'GET';
  const pdfLookup = prod && !generation && !health && !publisher && !lotRead && action === undefined;
  const metadataOnly = pdfLookup && request.method === 'HEAD';
  if (request.method !== method && !metadataOnly) {
    const response = reply(405, { error: 'Use ' + method + '.' });
    response.headers.set('Allow', pdfLookup ? 'GET, HEAD' : method);
    return response;
  }

  const supplied = /^Bearer ([A-Za-z0-9_-]{43,128})$/i.exec(
    request.headers.get('Authorization') ?? '',
  )?.[1];
  if (!supplied) return unauthorizedBot();
  const [presented, expected] = await Promise.all([tokenDigest(supplied), tokenDigest(token)]);
  let difference = 0;
  for (let index = 0; index < expected.length; index++) {
    difference |= expected[index] ^ presented[index];
  }
  if (difference !== 0) return unauthorizedBot();

  const repairedCodes = prod ? (env.DOTTIE_CLEAN_LINK_REPAIR_CODES ?? '').split(',') : [];
  if (publisher) return applicationAction(request, env.DOTTIE_RESUMES, env.HOMEPAGE_APPLICATIONS,
    async truthDigest => truthDigest === await canonicalInventoryDigest(await snapshot(env)), repairedCodes);

  if (prod && pathname === dottiePath + '/lot') {
    if (request.method !== 'GET') return reply(405, { error: 'Use GET.' });
    return lotSnapshot(env);
  }

  if (health) {
    try {
      if (!env.TEST_REFERENCE_WORKSPACE || !env.DOTTIE_RESUMES || !env.JD_CLIENT_LIMIT
        || !env.JD_HARNESS_LIMIT || !env.OPENAI_API_KEY || !env.JD_EVALUATION_MODEL)
        return reply(503, { error: 'Production configuration is incomplete.' });
      if (env.DOTTIE_EVALUATION_MODE !== 'lookup-luna')
        return reply(503, { error: 'Production requires Luna lookup.' });
      await env.IDENTITY_DB.prepare('SELECT count(*) AS matches FROM thingamajob_lot_lookup_fts WHERE thingamajob_lot_lookup_fts MATCH ?').bind('preflight').first();
      const canonical = await snapshot(env);
      return reply(200, { dataMode, truthDigest: await canonicalInventoryDigest(canonical),
        evaluationMode: 'lookup-luna', evaluationModel: 'gpt-6-luna', writingModel: 'local' });
    } catch {
      return reply(503, { error: 'Production workspace is unavailable.' });
    }
  }
  if (!prod && productionEnabled && (generation || feedback))
    return reply(404, { error: 'Not found' });

  const requestId = generation
    ? request.headers.get('Idempotency-Key')
    : resumeId;
  if (!uuid(requestId))
    return reply(400, { error: 'Supply a version 4 UUID as the evaluation ID.' });
  const evaluationId = requestId.toLowerCase();
  const downloadPath = dottiePath + '/' + evaluationId;
  const feedbackKey = request.headers.get('Idempotency-Key');
  if (feedback && !uuid(feedbackKey))
    return reply(400, { error: 'Supply a version 4 UUID as the feedback Idempotency-Key.' });
  const status = (code: number, error: string, retryable: boolean) => {
    const response = reply(code, { error, evaluationId, downloadPath, retryable });
    response.headers.set('X-Thingamajob-Resume-Id', evaluationId);
    response.headers.set('X-Thingamajob-Data-Mode', dataMode);
    if (metadataOnly) response.headers.set('X-Thingamajob-Retryable', String(retryable));
    return response;
  };
  const { OPENAI_API_KEY, JD_EVALUATION_MODEL, JD_CLIENT_LIMIT, JD_HARNESS_LIMIT, DOTTIE_RESUMES } = env;
  const key = dottiePrefix + (prod ? 'prod/' : '') + evaluationId + '/';

  try {
    if (!DOTTIE_RESUMES || !JD_CLIENT_LIMIT)
      return status(503, 'The résumé pilot is unavailable.', true);
    if (!(await JD_CLIENT_LIMIT.limit({ key: 'resume-api:dottie' })).success)
      return status(429, 'Too many requests. Wait a minute and try again.', true);

    const previous = await DOTTIE_RESUMES.get(key + 'request.json');
    if (previous) {
      const claimed = decode(await previous.arrayBuffer()) as DottieRequest;
      if ((claimed.dataMode ?? 'TEST') !== dataMode || claimed.workspaceId !== env.TEST_REFERENCE_WORKSPACE
        || ((ownerReport || feedback) && !claimed.workspaceId))
        return status(404, 'No result for this evaluation ID.', false);
      if (Date.now() - claimed.createdAt >= dottieRetentionMs)
        return status(410, 'This result expired.', false);
      if (ownerReport) {
        if (!(await DOTTIE_RESUMES.get(key + 'resume.pdf'))) {
          const failed = prod && await DOTTIE_RESUMES.get(key + 'failed.json');
          if (failed) {
            const { usage, stage, code, providerCode, rejectedRequirementCount } = decode(await failed.arrayBuffer());
            return reply(409, { dataMode, evaluationId, status: 'failed', usage,
              failureStage: stage, failureReason: code, providerCode,
              ...countDiagnostic(stage, code, rejectedRequirementCount) });
          }
          return status(409, 'The private report requires a completed PDF.', true);
        }
        const report = await DOTTIE_RESUMES.get(key + 'owner-report.json');
        if (!report) return status(404, 'No private report for this evaluation ID.', false);
        const data = decode(await report.arrayBuffer());
        return reply(200, claimed.application ? {
          ...data, portfolioUrl: applicationLink(claimed.application, repairedCodes),
        } : data);
      }
      if (feedback) {
        if (!(await DOTTIE_RESUMES.get(key + 'resume.pdf')))
          return status(409, 'Feedback requires a completed PDF.', true);
        return await recordDottieFeedback(
          request, DOTTIE_RESUMES, key, evaluationId, feedbackKey!.toLowerCase(), env, dataMode,
        );
      }
      if (generation) {
        const tag = request.headers.get('X-Thingamajob-Campaign-Tag')?.toLowerCase();
        if (tag !== claimed.campaignTag)
          return status(409, 'This evaluation ID is already assigned to another campaign tag.', false);
        if (claimed.postingDigest) {
          const prepared = await (prod ? intakeTeamJd(request) : intakeJd(request));
          const canonical = 'canonicalText' in prepared && typeof prepared.canonicalText === 'string'
            ? prepared.canonicalText : prepared.jobDescription;
          if (claimed.postingDigest !== await canonicalInventoryDigestForPosting(canonical))
            return status(409, 'Use a new request key for a deliberate résumé revision.', false);
        }
        return status(409, 'This evaluation ID was already submitted. Use the download path.', true);
      }
      const checkpoint = await DOTTIE_RESUMES.get(key + 'resume.json');
      if (!checkpoint) {
        const failed = await DOTTIE_RESUMES.get(key + 'failed.json');
        return failed || Date.now() - claimed.createdAt >= dottiePendingMs
          ? status(409, 'The result could not be recovered. Review before starting a new evaluation.', false)
          : status(409, 'The result is not ready. Poll the download path.', true);
      }
      return await storedDottiePdf(DOTTIE_RESUMES, key, evaluationId,
        decode(await checkpoint.arrayBuffer()) as ResumeCheckpoint, metadataOnly, repairedCodes);
    }
    if (!generation) return status(404, 'No result for this evaluation ID.', false);
    if (!OPENAI_API_KEY || !JD_EVALUATION_MODEL || !JD_HARNESS_LIMIT)
      return status(503, 'The résumé builder is unavailable.', true);

    if (prod && env.DOTTIE_EVALUATION_MODE !== 'lookup-luna')
      return status(503, 'Production requires Luna lookup.', false);
    const campaignTag = request.headers.get('X-Thingamajob-Campaign-Tag');
    if (campaignTag !== null && !uuid(campaignTag))
      return status(400, 'The campaign tag must be an opaque version 4 UUID.', false);
    const prepared = await (prod ? intakeTeamJd(request) : intakeJd(request));
    const { jobDescription } = prepared;
    const canonicalText = 'canonicalText' in prepared && typeof prepared.canonicalText === 'string'
      ? prepared.canonicalText : jobDescription;
    const managed = prod && request.headers.get('X-Thingamajob-Managed-Application') === '1';
    const reserved = managed ? await reservedEvaluation(DOTTIE_RESUMES, evaluationId) : undefined;
    const application = reserved ? { ...reserved, liveUrl: applicationLink(reserved, repairedCodes) } : undefined;
    if (managed && !application)
      return status(409, 'Reserve the application through Thingamajob before generating its PDF.', false);
    const pinnedDigest = prod ? request.headers.get('X-Thingamajob-Truth-Digest') : null;
    if (prod && !/^[a-f0-9]{64}$/.test(pinnedDigest ?? ''))
      return status(400, 'Supply the exact canonical revision from the production health check.', false);
    const pinnedCanonical = prod ? await snapshot(env) : undefined;
    if (pinnedCanonical && pinnedDigest !== await canonicalInventoryDigest(pinnedCanonical))
      return status(412, 'The canonical revision changed. Verify the revision before submitting.', false);
    // Only authenticated PROD requests with a server-side reservation qualify.
    const teamOverride = prod && !!application && env.TEAM_GENERATION_OVERRIDE === 'true';
    if (!teamOverride && !(await JD_HARNESS_LIMIT.limit({ key: 'temporary-jd-harness' })).success)
      return status(429, 'The résumé builder is busy. Wait a minute and try again.', true);

    const workspaceId = env.TEST_REFERENCE_WORKSPACE;
    if (!workspaceId) return status(503, 'The résumé pilot has no configured workspace.', false);
    const requestRecord = {
      workspaceId, dataMode, campaignTag: campaignTag?.toLowerCase(), createdAt: Date.now(),
      ...(application && { application, postingDigest: await canonicalInventoryDigestForPosting(canonicalText) }),
    };
    if (!(await DOTTIE_RESUMES.put(key + 'request.json', encode(requestRecord), createOnly)))
      return status(409, 'The result is not ready. Poll the download path.', true);

    const startedAt = Date.now();
    let stage: Parameters<typeof resumeFailureMarker>[0] = 'context';
    let checkpoint: ResumeCheckpoint;
    let evaluationUsage: ReturnType<typeof safeDetails> | undefined;
    const local = { model: 'local', inputTokens: 0, outputTokens: 0, totalTokens: 0,
      cachedInputTokens: 0, cacheWriteTokens: 0, cacheWrite30mTokens: 0, cacheWrite12hTokens: 0 };
    try {
      const canonical = pinnedCanonical ?? await snapshot(env);
      const truths = resumeEvidence(withOwnerPositioning(canonical));
      const privateNotes = await privateEvaluatorNotes(env.IDENTITY_DB, env, workspaceId);
      const truthDigest = await canonicalInventoryDigest(canonical);
      const assessment = reviewedGuidance(env.JD_ASSESSMENT_GUIDANCE, workspaceId, truthDigest, dataMode);
      const nightly = prod ? await activeGuidance(env, workspaceId) : undefined;
      const rules = [...new Set([...privateNotes.map(({ rule }) => rule), ...(assessment?.rules ?? []), ...(nightly?.rules ?? [])])];
      stage = 'evaluate';
      let evaluation: ReturnType<typeof validateEvaluation>;
      let lookup;
      if (prod) {
        // Never fall through to the general model, including on an empty or failed lookup.
        const { requiredLines, recovery } = await teamSourceControls(env, pinnedDigest!,
          requestRecord.postingDigest, jobDescription);
        const result = await evaluateWithLotLookup(env.IDENTITY_DB, workspaceId,
          pinnedDigest!, resumeEvidence(canonical), jobDescription,
          reasoner ?? openAiReasoner(OPENAI_API_KEY, 'gpt-6-luna', fetch, true, requiredLines),
          async usage => { evaluationUsage = safeDetails(usage); }, rules,
          recovery,
          requiredLines.length > 0);
        lookup = { mode: 'lookup-luna', candidateCount: result.candidateCount, localCount: result.localCount };
        stage = 'verify_evaluation';
        evaluation = validateEvaluation(result.result, jobDescription, truths, incompleteInventory, true, requiredLines);
        stage = 'verify_resume';
        checkpoint = { ...requestRecord, resume: assembleResumeFromRefs(truths, evaluation.requirements, jobDescription, true) };
      } else {
        const context = await evaluationContext(workspaceId, canonical, env);
        const rawEvaluation = await (reasoner ?? openAiReasoner(OPENAI_API_KEY, JD_EVALUATION_MODEL))
          .evaluate(jobDescription, truths, context, undefined, rules);
        stage = 'verify_evaluation';
        evaluation = validateEvaluation(rawEvaluation, jobDescription, truths, context);
        stage = 'compose';
        const rawResume = await composeResume(OPENAI_API_KEY, JD_EVALUATION_MODEL, jobDescription, truths);
        stage = 'verify_resume';
        checkpoint = { ...requestRecord, resume: validateResume(rawResume, truths, evaluation.requirements) };
      }
      stage = 'report';
      const report = {
        evaluationId,
        ...(application && { applicationId: application.applicationId, routeCode: application.code,
          portfolioUrl: application.liveUrl }),
        dataMode,
        jobDescription,
        truthDigest,
        ...(assessment && { assessmentGuidance: assessment }),
        ...(nightly && { nightlyGuidance: nightly }),
        evaluation,
        ...(prod && { lookup, usage: { evaluation: evaluationUsage ?? local, writing: local } }),
        privateEvaluatorNotes: privateNotes,
      };
      if (!(await DOTTIE_RESUMES.put(key + 'owner-report.json', encode(report), createOnly)))
        throw new EvaluationUnavailable('owner_report_storage');
    } catch (error) {
      const marker = resumeFailureMarker(stage, error, Date.now() - startedAt);
      await DOTTIE_RESUMES.put(key + 'failed.json', encode({
        ...marker, ...(prod && { usage: { evaluation: evaluationUsage ?? null, writing: local } }),
      }), createOnly);
      return status(422, 'The result could not be generated and verified.', false);
    }

    const saved = await DOTTIE_RESUMES.put(key + 'resume.json', encode(checkpoint), createOnly);
    if (!saved) return status(409, 'The result is not ready. Poll the download path.', true);
    return await storedDottiePdf(DOTTIE_RESUMES, key, evaluationId, checkpoint);
  } catch (error) {
    if (error instanceof JdIntakeError) return status(error.status, error.message, false);
    return status(503, feedback
      ? 'Feedback could not be saved. Retry with the same feedback Idempotency-Key.'
      : 'The résumé could not be delivered. Check the download path.', true);
  }
}

type DottieCorrection = { original: string; corrected: string };
type DottieFeedback = { assessment?: ReturnType<typeof assessmentDraft>; feedback: string; corrections: DottieCorrection[] };
type DottieFeedbackInput = DottieFeedback & { 'LoT proposals': AgentLoTProposal[] };

async function recordDottieFeedback(
  request: Request,
  bucket: OriginalBucket,
  resumeKey: string,
  evaluationId: string,
  feedbackId: string,
  env: JdHarnessEnvironment,
  dataMode: DottieDataMode,
) {
  const mediaType = request.headers.get('Content-Type')?.split(';', 1)[0].trim().toLowerCase();
  if (mediaType !== 'application/json')
    return reply(415, { error: 'Send feedback as application/json.' });

  let bytes: Uint8Array;
  try {
    bytes = await boundedBytes(request.body, 16_384);
  } catch {
    return reply(413, { error: 'Feedback must be at most 16 KB.' });
  }

  let input: DottieFeedbackInput;
  try {
    input = parseDottieFeedback(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)));
  } catch {
    return reply(400, { error: 'Send a feedback string and optional original/corrected entries.' });
  }

  const { 'LoT proposals': proposals, ...note } = input;
  const { DOTTIE_LOT_PROPOSER_ACTOR: actor, TEST_REFERENCE_WORKSPACE: workspaceId } = env;
  if (proposals.length && (!actor || !workspaceId))
    return reply(503, { error: 'LoT proposal intake is unavailable.' });
  const proposalDigest = proposals.length
    ? [...await tokenDigest(JSON.stringify(proposals))]
        .map((byte) => byte.toString(16).padStart(2, '0')).join('')
    : undefined;
  const key = resumeKey + 'feedback/' + feedbackId + '.json';
  const receipt = { evaluationId, feedbackId, dataMode };
  let scope;
  if (note.assessment) {
    const report = await bucket.get(resumeKey + 'owner-report.json');
    if (!report) return reply(409, { error: 'Assessment feedback requires the saved owner report.' });
    const source = decode(await report.arrayBuffer());
    if (source.evaluationId !== evaluationId || source.dataMode !== dataMode || !source.truthDigest)
      return reply(409, { error: 'Assessment source mismatch.' });
    scope = { workspace: workspaceId, digest: source.truthDigest };
  }
  const saved = await bucket.put(key, encode({ ...receipt, ...scope, createdAt: Date.now(), note, proposalDigest }), createOnly);
  if (!saved) {
    const existing = await bucket.get(key);
    if (!existing) throw new Error('Feedback receipt unavailable');
    const stored = decode(await existing.arrayBuffer()) as { note: DottieFeedback; proposalDigest?: string };
    if (JSON.stringify(stored.note) !== JSON.stringify(note) || stored.proposalDigest !== proposalDigest)
      return reply(409, { ...receipt, error: 'This feedback ID already has different content.' });
  }

  const proposalReceipts = [];
  try {
    for (const [index, proposal] of proposals.entries()) {
      const request = new Request('https://api-test.djamespoer.com/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': 'dottie-' + evaluationId + '-' + feedbackId + '-' + index,
        },
        body: JSON.stringify(agentProposalInput(proposal, 'Dottie ' + dataMode + ', evaluation ' + evaluationId)),
      });
      const result = await createDottieProposal(request, env.IDENTITY_DB, workspaceId!, actor!);
      proposalReceipts.push({ proposalId: result.proposalId, disposition: result.reviewDisposition });
    }
  } catch (error) {
    if (error instanceof ReviewConflict) return reply(409, { ...receipt, error: 'Proposal conflict.' });
    if (error instanceof AccessDenied || error instanceof AssertionInputError)
      return reply(422, { ...receipt, proposalReceipts, error: 'The proposal or its registered evidence could not be accepted for review.' });
    return reply(503, { ...receipt, proposalReceipts, error: 'Retry this feedback ID and body to finish proposal intake.' });
  }
  return reply(saved ? 201 : 200, { ...receipt, ...(proposals.length ? { proposalReceipts } : {}) });
}

function parseDottieFeedback(body: unknown): DottieFeedbackInput {
  const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);
  if (!isRecord(body) || Object.keys(body).some((key) => key !== 'feedback' && key !== 'corrections' && key !== 'LoT proposals'))
    throw new Error('Invalid feedback object');

  const text = (value: unknown, max: number) => {
    if (typeof value !== 'string' || value.length > max) throw new Error('Invalid feedback text');
    return value.trim();
  };
  const feedback = text(body['feedback'], 4000);
  if (!feedback) throw new Error('Empty feedback');
  const corrections = body['corrections'] === undefined ? [] : body['corrections'];
  if (!Array.isArray(corrections) || corrections.length > 12)
    throw new Error('Invalid corrections');
  const assessment = assessmentDraft(feedback);
  if (assessment && (body['LoT proposals'] !== undefined || corrections.length)) throw new Error('Separate assessment feedback');
  return {
    feedback,
    ...(assessment && { assessment }),
    'LoT proposals': parseAgentLoTProposals(body['LoT proposals']),
    corrections: corrections.map((entry: unknown) => {
      if (!isRecord(entry) || Object.keys(entry).sort().join(',') !== 'corrected,original')
        throw new Error('Invalid correction');
      const original = text(entry['original'], 1000);
      const corrected = text(entry['corrected'], 1000);
      if (original === corrected) throw new Error('Empty correction');
      return { original, corrected };
    }),
  };
}

async function storedDottiePdf(
  bucket: OriginalBucket,
  key: string,
  evaluationId: string,
  checkpoint: ResumeCheckpoint,
  metadataOnly = false,
  repairedCodes: readonly string[] = [],
) {
  const repaired = checkpoint.application && applicationLink(checkpoint.application, repairedCodes) !== checkpoint.application.liveUrl
    ? await applicationPdf(bucket, key + 'resume.pdf', checkpoint.application, repairedCodes) : null;
  const response = await storedResumePdf(bucket, key + 'resume.pdf', checkpoint.resume, {
    source: 'dottie', resumeId: evaluationId, campaignTag: checkpoint.campaignTag,
    portfolioUrl: checkpoint.application?.liveUrl,
  }, metadataOnly, repaired);
  response.headers.set('X-Thingamajob-Data-Mode', checkpoint.dataMode ?? 'TEST');
  return response;
}

async function tokenDigest(token: string) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));
}

// The normalized identity is for deduplication only. Positional constraints
// and additional budget apply exclusively to the exact source evaluated.
export async function teamSourceControls(
  env: Pick<JdHarnessEnvironment, 'DOTTIE_REQUIRED_LINES' | 'DOTTIE_LOOKUP_RECOVERY'>,
  inventory: string, canonicalDigest: string | undefined, source: string,
) {
  const exact = canonicalDigest ? await canonicalInventoryDigestForPosting(source) : undefined;
  const binding = env.DOTTIE_REQUIRED_LINES;
  if (canonicalDigest && canonicalDigest !== exact && binding?.startsWith(inventory + ':' + canonicalDigest + ':'))
    throw new EvaluationUnavailable('coverage_config');
  return {
    requiredLines: requiredPostingLines(binding, inventory, exact, source),
    recovery: approvedLookup(env.DOTTIE_LOOKUP_RECOVERY, inventory, exact),
  };
}

async function canonicalInventoryDigestForPosting(posting: string) {
  return Array.from(await tokenDigest(posting), byte => byte.toString(16).padStart(2, '0')).join('');
}

function unauthorizedBot() {
  const response = reply(401, { error: 'A valid integration token is required.' });
  response.headers.set('WWW-Authenticate', 'Bearer');
  return response;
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
  try {
    const response = await renderTailoredResume(env, identity.id, 'website', identity);
    if (response.ok) return response;
    const error = await response.json() as { error: string };
    return reply(response.status, { ...error, evaluationId: identity.id });
  } catch {
    return reply(503, {
      error: 'The résumé could not be delivered. Retry the download from this brief.',
      evaluationId: identity.id,
    });
  }
}

async function renderTailoredResume(
  env: JdHarnessEnvironment,
  attemptId: string,
  source: ResumeSource,
  identity?: ReturnType<typeof attemptIdentity>,
): Promise<Response> {
  const bucket = env.PUBLIC_EVALUATIONS;
  if (!bucket?.get) throw new EvaluationUnavailable('configuration');
  const store = async (part: string, value: unknown) => {
    await bucket.put!(
      PUBLIC_PREFIX + attemptId + '/' + part + '.json',
      new TextEncoder().encode(JSON.stringify(value)),
      createOnly,
    );
  };
  let resume = await readPublicContent<ReturnType<typeof validateResume>>(env, attemptId, 'resume-v2');
  if (!resume) {
    if (!bucket.put || !env.OPENAI_API_KEY || !env.JD_EVALUATION_MODEL || !env.JD_HARNESS_LIMIT)
      throw new EvaluationUnavailable('configuration');
    if (!(await env.JD_HARNESS_LIMIT.limit({ key: 'temporary-jd-harness' })).success)
      return reply(429, { error: 'The résumé builder is busy. Wait a minute and try again.' });
    const evaluated = await readPublicContent<{ jobDescription: unknown }>(env, attemptId, 'evaluated');
    if (typeof evaluated?.jobDescription !== 'string')
      return reply(409, { error: 'Evaluate a job description first.' });
    const evaluatedResult = await readPublicContent<{ requirements: EvaluatedRequirement[] }>(
      env, attemptId, 'result',
    );
    if (!Array.isArray(evaluatedResult?.requirements))
      return reply(409, { error: 'Evaluate a job description first.' });
    const truths = resumeEvidence(withOwnerPositioning(await snapshot(env)));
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
    const validated = validateResume(raw, truths, evaluatedResult.requirements);
    await store('resume-v2', { policy: RESUME_POLICY, ...validated });
    resume = await readPublicContent<TailoredResume>(env, attemptId, 'resume-v2');
    if (!resume) throw new EvaluationUnavailable('resume_storage');
  }
  if (identity) await publicEvent(env, identity, 'resume_generated', 'pdf');
  const digest = await tokenDigest(attemptId + '/' + source);
  const id = [...digest.slice(0, 16)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  const fileId = id.slice(0, 8) + '-' + id.slice(8, 12) + '-4' + id.slice(13, 16)
    + '-8' + id.slice(17, 20) + '-' + id.slice(20);
  return storedResumePdf(bucket, PUBLIC_PREFIX + attemptId + '/resume-v3-' + source + '.pdf',
    resume, { source, resumeId: fileId });
}

async function storedResumePdf(
  bucket: Partial<OriginalBucket>,
  key: string,
  resume: TailoredResume,
  attribution: Parameters<typeof renderResumePdf>[1],
  metadataOnly = false,
  saved?: Awaited<ReturnType<OriginalBucket['get']>>,
) {
  let object = saved ?? await bucket.get?.(key);
  if (!object) {
    const rendered = await renderResumePdf(resume, attribution);
    if (!bucket.put) throw new EvaluationUnavailable('resume_storage');
    await bucket.put(key, rendered, createOnly);
    object = await bucket.get?.(key);
    if (!object) throw new EvaluationUnavailable('resume_storage');
  }
  const body = metadataOnly ? null : new Blob([await object.arrayBuffer()], { type: 'application/pdf' });
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'X-Thingamajob-Resume-Id': attribution.resumeId,
      'Content-Disposition': 'attachment; filename="' + resumeFileName(resume.headline) + '"',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex, nofollow',
      'Referrer-Policy': 'no-referrer',
    },
  });
}
