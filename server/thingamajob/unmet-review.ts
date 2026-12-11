// SCRUM-282: James's private review of the qualifications public evaluations did not find
// in his Library of Truth. Each unmet row is either a missing fact or a bad inference; this
// view lets him see them, grouped, and label them so an agent can fix the cause.
// Read-only toward the Library of Truth: labels only queue follow-up work.
import type { EvaluatedRequirement } from './jd-contract.ts';
import { isQualificationRequirement } from './jd-policy.ts';
import { PUBLIC_PREFIX, uuid, type PublicEvaluationEnvironment } from './public-evaluation.ts';
import { mutationAuthorization, recheckWorkspace } from './workspace-access.ts';
import type { WorkspaceAccess } from './workspace-access.ts';
import { privateEvaluatorNotes } from './private-evaluator-guidance.ts';
import type { PrivateGuidanceConfiguration } from './private-evaluator-guidance.ts';
import { AccessDenied } from './access-identity.ts';

export const REVIEW_LABELS = ['missing_fact', 'bad_inference'] as const;
export type ReviewLabel = (typeof REVIEW_LABELS)[number];
/** Enough recent evaluations to spot repeated misses without an unbounded R2 fan-out. */
const REVIEW_LIMIT = 50;

export interface ReviewEnvironment extends PublicEvaluationEnvironment, PrivateGuidanceConfiguration {}
export class ReviewInputError extends Error {}

export interface UnmetRow {
  requirementId: string;
  requirement: string;
  importance: EvaluatedRequirement['importance'];
  outcome: EvaluatedRequirement['outcome'];
  basis: EvaluatedRequirement['basis'];
  reasoning: string;
  materialGaps: string[];
  relatedTruths: { truthId: string; statement: string; relation: string }[];
  label: ReviewLabel | null;
}
export interface ReviewedEvaluation {
  attemptId: string;
  evaluatedAt: string;
  jobTitle: string;
  company: string;
  policyVersion: string;
  internal: boolean;
  met: number;
  unmet: UnmetRow[];
}
export interface RequirementGroup {
  requirement: string;
  count: number;
  /** Visitor runs only; INTERNAL QA runs are tagged, not counted as real demand. */
  visitorCount: number;
  attempts: { attemptId: string; requirementId: string }[];
}

/** Public evaluations judge the reference workspace's record, so only its owner reviews them. */
function assertReviewOwner(env: ReviewEnvironment, scope: WorkspaceAccess) {
  if (
    scope.operation !== 'owner' ||
    !env.TEST_REFERENCE_WORKSPACE ||
    scope.workspaceId !== env.TEST_REFERENCE_WORKSPACE
  )
    throw new AccessDenied();
}

/** Same requirement worded with different case or spacing still groups together. */
const groupKey = (text: string) => text.toLowerCase().replace(/\s+/g, ' ').trim();

type StoredRequirement = Omit<EvaluatedRequirement, 'evidence'> & {
  evidence: (EvaluatedRequirement['evidence'][number] & { statement?: string })[];
};
interface StoredResult {
  evaluatedAt?: string;
  policyVersion?: string;
  jobTitle?: string;
  company?: string;
  requirements?: StoredRequirement[];
}
interface AttemptRow {
  attempt_id: string;
  policy_version: string;
  created_at: number;
  internal: number;
}

async function readResult(env: ReviewEnvironment, attemptId: string) {
  const object = await env.PUBLIC_EVALUATIONS?.get?.(PUBLIC_PREFIX + attemptId + '/result.json');
  if (!object) return null;
  return JSON.parse(new TextDecoder().decode(await object.arrayBuffer())) as StoredResult;
}

export async function listUnmetReview(env: ReviewEnvironment, scope: WorkspaceAccess) {
  assertReviewOwner(env, scope);
  await recheckWorkspace(scope);
  if (!env.PUBLIC_EVALUATIONS?.get) throw new Error('Public evaluation storage unavailable');

  // Only completed runs still inside the 90-day retention window.
  const attempts = await env.IDENTITY_DB.prepare(
    `SELECT json_group_array(json_object('attempt_id',attempt_id,'policy_version',policy_version,
       'created_at',created_at,'internal',internal)) rows FROM
     (SELECT attempt_id,policy_version,created_at,
        coalesce(json_extract(metadata_json,'$.internal'),0) internal
      FROM thingamajob_public_attempts
      WHERE status='complete' AND expires_at>unixepoch()
      ORDER BY created_at DESC LIMIT ?)`,
  )
    .bind(REVIEW_LIMIT)
    .first<{ rows: string }>();
  const labels = await env.IDENTITY_DB.prepare(
    `SELECT json_group_object(attempt_id||'/'||requirement_id,label) labels
     FROM thingamajob_unmet_labels WHERE workspace_id=?`,
  )
    .bind(scope.workspaceId)
    .first<{ labels: string }>();
  const labelFor: Record<string, ReviewLabel> = JSON.parse(labels?.labels ?? '{}');

  const evaluations: ReviewedEvaluation[] = [];
  for (const attempt of JSON.parse(attempts?.rows ?? '[]') as AttemptRow[]) {
    if (!uuid(attempt.attempt_id)) continue;
    const result = await readResult(env, attempt.attempt_id);
    if (!result?.requirements) continue;
    const qualifications = result.requirements.filter((r): r is StoredRequirement =>
      isQualificationRequirement(r),
    );
    evaluations.push({
      attemptId: attempt.attempt_id,
      evaluatedAt: result.evaluatedAt ?? new Date(attempt.created_at * 1000).toISOString(),
      jobTitle: result.jobTitle ?? '',
      company: result.company ?? '',
      policyVersion: result.policyVersion ?? attempt.policy_version,
      internal: Number(attempt.internal) === 1,
      met: qualifications.filter((r) => r.outcome === 'MET').length,
      unmet: qualifications
        .filter((r) => r.outcome !== 'MET')
        .map((r) => ({
          requirementId: r.id,
          requirement: r.requirement,
          importance: r.importance,
          outcome: r.outcome,
          basis: r.basis,
          reasoning: r.reasoning,
          materialGaps: r.materialGaps ?? [],
          relatedTruths: (r.evidence ?? []).map((e) => ({
            truthId: e.truthId,
            statement: e.statement ?? e.quote,
            relation: e.relation,
          })),
          label: labelFor[attempt.attempt_id + '/' + r.id] ?? null,
        })),
    });
  }

  const groups = new Map<string, RequirementGroup>();
  for (const evaluation of evaluations)
    for (const row of evaluation.unmet) {
      const key = groupKey(row.requirement);
      const group = groups.get(key) ?? {
        requirement: row.requirement,
        count: 0,
        visitorCount: 0,
        attempts: [],
      };
      group.count++;
      if (!evaluation.internal) group.visitorCount++;
      group.attempts.push({ attemptId: evaluation.attemptId, requirementId: row.requirementId });
      groups.set(key, group);
    }
  const notes = await privateEvaluatorNotes(env.IDENTITY_DB, env, scope.workspaceId);
  if (notes.length) await recheckWorkspace(scope);
  return {
    ...(notes.length ? { privateEvaluatorNotes: notes } : {}),
    evaluations,
    groups: [...groups.values()].sort(
      (a, b) => b.count - a.count || a.requirement.localeCompare(b.requirement),
    ),
  };
}

/** Sets or clears one row's label. The write commits only while the caller still owns the workspace. */
export async function setUnmetLabel(
  request: Request,
  env: ReviewEnvironment,
  scope: WorkspaceAccess,
) {
  assertReviewOwner(env, scope);
  let body: { attemptId?: unknown; requirementId?: unknown; label?: unknown };
  try {
    body = await request.json();
  } catch {
    throw new ReviewInputError();
  }
  const { attemptId, requirementId, label } = body;
  if (
    !uuid(typeof attemptId === 'string' ? attemptId : null) ||
    typeof requirementId !== 'string' ||
    !/^[a-zA-Z0-9_.:-]{1,100}$/.test(requirementId) ||
    (label !== null && !REVIEW_LABELS.includes(label as ReviewLabel))
  )
    throw new ReviewInputError();
  const owner = mutationAuthorization(scope, 'owner');
  if (label === null) {
    await env.IDENTITY_DB.batch([
      env.IDENTITY_DB.prepare(
        `DELETE FROM thingamajob_unmet_labels
         WHERE attempt_id=? AND requirement_id=? AND workspace_id=? AND ${owner.sql}`,
      ).bind(attemptId as string, requirementId, scope.workspaceId, ...owner.bindings),
    ]);
  } else {
    // Only a live, completed attempt can be labelled; expired ones are already gone.
    await env.IDENTITY_DB.batch([
      env.IDENTITY_DB.prepare(
        `INSERT INTO thingamajob_unmet_labels
           (attempt_id,requirement_id,workspace_id,label,actor_id,updated_at)
         SELECT attempt_id,?,?,?,?,unixepoch() FROM thingamajob_public_attempts
         WHERE attempt_id=? AND status='complete' AND expires_at>unixepoch() AND ${owner.sql}
         ON CONFLICT(attempt_id,requirement_id,workspace_id)
         DO UPDATE SET label=excluded.label,actor_id=excluded.actor_id,updated_at=excluded.updated_at`,
      ).bind(
        requirementId,
        scope.workspaceId,
        label as string,
        scope.actorId,
        attemptId as string,
        ...owner.bindings,
      ),
    ]);
  }
  const saved = await env.IDENTITY_DB.prepare(
    `SELECT label FROM thingamajob_unmet_labels
     WHERE attempt_id=? AND requirement_id=? AND workspace_id=?`,
  )
    .bind(attemptId as string, requirementId, scope.workspaceId)
    .first<{ label: ReviewLabel }>();
  if ((saved?.label ?? null) !== label) throw new ReviewInputError();
  return { attemptId, requirementId, label };
}
