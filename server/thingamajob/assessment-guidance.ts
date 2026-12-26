import type { PrivateGuidanceRule } from './private-evaluator-guidance.ts';

// Private feedback stays inert. Only these reviewed identifiers can change retrieval.
const allowed = ['approval_controls', 'current_practice', 'reusable_patterns', 'web_operations', 'framework_alternatives'] as const;
type Rule = typeof allowed[number];
const identifier = (s: unknown): s is string => typeof s === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(s);
const isRule = (s: unknown): s is Rule => typeof s === 'string' && allowed.some(rule => rule === s);
const fields = (value: unknown, keys: string): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).sort().join(',') === keys;

export function assessmentDraft(feedback: string) {
  if (!feedback.startsWith('assessment_guidance:')) return;
  const value: unknown = JSON.parse(feedback.slice('assessment_guidance:'.length));
  if (!fields(value, 'before,corrected,criterion,refs,rule') || !isRule(value.rule)
    || !Array.isArray(value.refs) || !value.refs.length || value.refs.length > 12 || !value.refs.every(identifier))
    throw new Error('Invalid assessment draft');
  const text = (s: unknown) => {
    if (typeof s !== 'string' || !s.trim() || s.length > 800) throw new Error('Invalid assessment field');
    return s.trim();
  };
  const before = text(value.before);
  const corrected = text(value.corrected);
  if (before === corrected) throw new Error('No change');
  return { type: 'assessment_guidance', status: 'draft', criterion: text(value.criterion),
    refs: value.refs, before, corrected, rule: value.rule };
}

export function reviewedGuidance(raw: string | undefined, workspace: string, digest: string, mode: string) {
  if (!raw) return;
  try {
    const set: unknown = JSON.parse(raw);
    if (!fields(set, 'approvals,digest,mode,revision,workspace') || !workspace || set.workspace !== workspace
      || set.mode !== mode || !/^[a-f0-9]{64}$/.test(digest) || set.digest !== digest || !identifier(set.revision)
      || !Array.isArray(set.approvals) || !set.approvals.length || set.approvals.length > 16) return;
    const rules = new Set<PrivateGuidanceRule>();
    const seen = new Set<string>();
    for (const item of set.approvals) {
      if (!fields(item, 'acceptedBy,feedbackId,rule') || !identifier(item.acceptedBy)
        || typeof item.feedbackId !== 'string' || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(item.feedbackId)
        || seen.has(item.feedbackId) || !isRule(item.rule)) return;
      rules.add(item.rule);
      seen.add(item.feedbackId);
    }
    return { revision: set.revision, rules: [...rules].sort() };
  } catch {
    return;
  }
}
