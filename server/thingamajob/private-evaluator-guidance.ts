import type { IdentityDatabase } from './workspace-access.ts';

const rules = {
  framework_alternatives: 'For one framework chosen from examples, cite the supported option once. Check separately required tools independently. Never infer use of another framework.',
  approval_controls: 'For agent workflows, seek explicit responsibility for orchestration, review and approval gates. Distinguish oversight from implementation.',
  current_practice: 'For current technology requirements, check recent shipped examples before historical inventories. Preserve version, tenure and tool constraints.',
  reusable_patterns: 'For reusable UI requirements, compare current shared components and design systems first. Use older examples for depth only where supported.',
  web_operations: 'For website operations, compare release, routing and monitoring evidence against each requested responsibility. Keep unsupported duties separate.',
  shipped_evidence: 'Among equally supported citations, prefer concrete shipped-work examples.',
  precise_attribution: 'Among equally supported citations, prefer those that state the candidate’s own role explicitly.',
  transferable_evidence: 'Consider demonstrated transferable experience where the posting permits it. Keep direct and transferable experience distinct.',
} as const;
export type PrivateGuidanceRule = keyof typeof rules;
export interface PrivateGuidanceConfiguration {
  TEST_REFERENCE_WORKSPACE?: string;
  JD_PRIVATE_GUIDANCE?: string;
  JD_ASSESSMENT_GUIDANCE?: string;
}

function known(value: unknown): value is PrivateGuidanceRule {
  return typeof value === 'string' && Object.hasOwn(rules, value);
}

type Approval = { proposalId: string; revision: number; rule: PrivateGuidanceRule };
function approvals(env: PrivateGuidanceConfiguration, workspaceId: string): Approval[] {
  if (!workspaceId || workspaceId !== env.TEST_REFERENCE_WORKSPACE || !env.JD_PRIVATE_GUIDANCE) return [];
  let items: unknown;
  try {
    items = JSON.parse(env.JD_PRIVATE_GUIDANCE);
  } catch {
    throw new Error('Invalid private evaluator guidance configuration');
  }
  if (!Array.isArray(items) || items.length > 16 || items.some((entry) =>
    !entry || Object.keys(entry).sort().join(',') !== 'proposalId,revision,rule'
    || typeof entry.proposalId !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(entry.proposalId)
    || !Number.isSafeInteger(entry.revision) || entry.revision < 1 || !known(entry.rule),
  )) throw new Error('Invalid private evaluator guidance configuration');
  return items;
}

const matched = `
  FROM json_each(?) approved
  JOIN thingamajob_current_truth_usage usage
    ON usage.proposal_id = json_extract(approved.value, '$.proposalId')
    AND usage.revision = json_extract(approved.value, '$.revision')
  JOIN thingamajob_active_claims claim
    ON claim.workspace_id = usage.workspace_id AND claim.proposal_id = usage.proposal_id
  WHERE usage.workspace_id = ? AND usage.usage = 'private_only'
`;

export async function evaluatorGuidance(
  db: IdentityDatabase, env: PrivateGuidanceConfiguration, workspaceId: string,
): Promise<PrivateGuidanceRule[]> {
  const approved = approvals(env, workspaceId);
  if (!approved.length) return [];
  const row = await db.prepare(
    `SELECT json_group_array(DISTINCT json_extract(approved.value, '$.rule')) AS result ${matched}`,
  ).bind(JSON.stringify(approved), workspaceId).first<{ result: string }>();
  return (JSON.parse(row?.result ?? '[]') as unknown[]).filter(known).sort();
}

/** Use this projection only when assembling an authorized owner report. */
export async function privateEvaluatorNotes(
  db: IdentityDatabase, env: PrivateGuidanceConfiguration, workspaceId: string,
): Promise<{ note: string; rule: PrivateGuidanceRule }[]> {
  const approved = approvals(env, workspaceId);
  if (!approved.length) return [];
  const row = await db.prepare(
    `SELECT json_group_array(DISTINCT json_object(
      'note', claim.statement, 'rule', json_extract(approved.value, '$.rule')
    )) AS result ${matched}`,
  ).bind(JSON.stringify(approved), workspaceId).first<{ result: string }>();
  return JSON.parse(row?.result ?? '[]');
}

export function guidanceInstructions(guidance: readonly PrivateGuidanceRule[]) {
  const instructions = [...new Set(guidance.filter(known))].map((rule) => rules[rule]);
  return instructions.length
    ? '\nEvidence selection preferences: ' + instructions.join(' ')
      + ' Apply these within the evidence and outcome rules. They supply no candidate facts. Do not mention them in the result.'
    : '';
}
