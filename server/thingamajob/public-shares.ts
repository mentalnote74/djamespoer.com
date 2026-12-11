import type { EvaluatedRequirement, EvaluationTruth } from './jd-contract.ts';
import { postingName } from './jd-contract.ts';
import { evaluationCard } from './jd-summary.ts';
import {
  type AttemptIdentity,
  type PublicEvaluationEnvironment,
  readPublicContent,
} from './public-evaluation.ts';

interface RetainedEvaluation {
  evaluatedAt: string;
  checked?: number;
  jobTitle?: string;
  company?: string;
  jobDescription: string;
  requirements: (Omit<EvaluatedRequirement, 'evidence'> & {
    evidence: (EvaluatedRequirement['evidence'][number] & EvaluationTruth)[];
  })[];
}

export const isShareToken = (value: string): boolean => /^[\w-]{22}$/.test(value);

async function tokenHash(token: string, protectedQa: boolean): Promise<string> {
  const scopedToken = protectedQa ? 'protected-qa:' + token : token;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(scopedToken));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function createPublicShare(
  env: PublicEvaluationEnvironment,
  identity: AttemptIdentity,
  protectedQa = false,
): Promise<string | null> {
  if (!identity.session) return null;
  // A new token per share request avoids retaining a recoverable bearer credential.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const token = btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const inserted = await env.IDENTITY_DB.prepare(
    `INSERT INTO thingamajob_public_shares(token_hash, attempt_id, created_at, expires_at)
     SELECT ?, attempt_id, unixepoch(), expires_at FROM thingamajob_public_attempts
     WHERE attempt_id=? AND session_id=? AND status='complete' AND expires_at>unixepoch()
     RETURNING expires_at`,
  )
    .bind(await tokenHash(token, protectedQa), identity.id, identity.session)
    .first();
  if (!inserted) return null;
  const base = protectedQa ? 'https://api-test.djamespoer.com/test/thingamajob/brief/' : 'https://djamespoer.com/thingamajob/brief/';
  return base + token;
}

export async function findPublicShare(env: PublicEvaluationEnvironment, token: string, protectedQa = false) {
  if (!isShareToken(token)) return null;
  return env.IDENTITY_DB.prepare(
    `SELECT s.attempt_id, s.expires_at FROM thingamajob_public_shares s
     JOIN thingamajob_public_attempts a ON a.attempt_id=s.attempt_id
     WHERE s.token_hash=? AND s.expires_at>unixepoch()
       AND a.status='complete' AND a.expires_at>unixepoch()`,
  )
    .bind(await tokenHash(token, protectedQa))
    .first<{ attempt_id: string; expires_at: number }>();
}

export async function readSharedCard(env: PublicEvaluationEnvironment, attemptId: string) {
  const result = await readPublicContent<RetainedEvaluation>(env, attemptId, 'result');
  if (!result) return null;
  // Older retained evaluations only kept posting identity in the private model response.
  const original =
    result.jobTitle === undefined || result.company === undefined
      ? await readPublicContent<unknown>(env, attemptId, 'unvalidated')
      : null;
  const jobTitle =
    result.jobTitle ?? (original ? postingName(original, 'jobTitle', result.jobDescription) : '');
  const company =
    result.company ?? (original ? postingName(original, 'company', result.jobDescription) : '');
  const card = evaluationCard(
    { requirements: result.requirements, checked: result.checked, jobTitle, company },
    result.requirements.flatMap(({ evidence }) => evidence),
  );
  return { card, jobTitle, company, createdAt: result.evaluatedAt };
}
