import type { RoleEvaluation, EvaluatedRequirement } from './jd-contract.ts';
import { isQualificationRequirement, needsClarification } from './jd-policy.ts';

/** Owner-stated positioning for the public portfolio evaluator (SCRUM-177). */
export const PUBLIC_LEARNER_NOTE =
  'James has 23+ years of experience working with the web, including 15+ years of professional experience. Every job skill he has ever needed, he learned on the job, and his résumé shows he does it to a professional level, again and again.';

const rank = (r: EvaluatedRequirement) =>
  r.importance === 'required' ? 0 : r.importance === 'unspecified' ? 1 : 2;
const ordered = (items: EvaluatedRequirement[]) => [...items].sort((a, b) => rank(a) - rank(b));
const brief = (text: string) => {
  const clean = text
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.?!]+$/, '');
  return clean.length > 190 ? clean.slice(0, 187).replace(/\s+\S*$/, '') + '…' : clean;
};

/** Structured public pitch (SCRUM-195) so the widget renders real lists, never parsed prose. */
export interface EvaluationCard {
  verdict: string;
  met: number;
  total: number;
  requiredMet: number;
  requiredTotal: number;
  strengths: string[];
  rampUp: string[];
  learnerNote: string;
  clarification?: string;
  jobTitle: string;
  company: string;
}

export function evaluationCard(result: RoleEvaluation): EvaluationCard {
  const rows = result.requirements.filter(isQualificationRequirement);
  const required = rows.filter((r) => r.importance === 'required');
  const rampUp = ordered(rows.filter((r) => r.outcome !== 'MET')).map((r) => brief(r.requirement));
  const clarification = publicClarification(result, false);
  return {
    verdict: 'Yes, James can do this job.',
    met: rows.filter((r) => r.outcome === 'MET').length,
    total: rows.length,
    requiredMet: required.filter((r) => r.outcome === 'MET').length,
    requiredTotal: required.length,
    strengths: ordered(rows.filter((r) => r.outcome === 'MET')).map((r) => brief(r.requirement)),
    rampUp,
    learnerNote: rampUp.length ? PUBLIC_LEARNER_NOTE : '',
    jobTitle: result.jobTitle ?? '',
    company: result.company ?? '',
    ...(clarification ? { clarification } : {}),
  };
}

// Only real logistics conflicts or a genuinely ambiguous JD reach the reader; questions
// about the candidate's own proficiency never do. The public pitch and card (SCRUM-239)
// never ask about qualifications at all: unresolved qualifications already read as ramp-up.
function publicClarification(
  result: RoleEvaluation,
  qualifications: boolean,
): string | undefined {
  const clarification = ordered(result.requirements).find(
    (r) =>
      needsClarification(r) &&
      r.basis !== 'historical_current_uncertainty' &&
      (qualifications || !isQualificationRequirement(r)),
  );
  if (!clarification) return undefined;
  return clarification.basis === 'conflicting_evidence'
    ? 'Conflicting ' +
        (isQualificationRequirement(clarification) ? 'career' : 'logistical') +
        ' evidence needs clarification for: ' +
        brief(clarification.requirement) +
        '.'
    : (isQualificationRequirement(clarification)
        ? 'Clarification needed: '
        : 'Logistical clarification needed: ') +
        brief(clarification.question ?? 'Does your stated constraint still apply to this role?') +
        '?';
}

/** Presentation only: consumes final validated outcomes; never reclassifies evidence.
 * The public evaluator's job is to sell James (owner direction, SCRUM-177): its verdict is
 * always yes, strengths stay evidence-backed, and anything not yet in the record reads as
 * ramp-up, never as a public question about the candidate. */
export function evaluationSummary(
  result: RoleEvaluation,
  _completeInventory: boolean,
  pitch = false,
): string {
  const rows = result.requirements.filter(isQualificationRequirement);
  const required = rows.filter((r) => r.importance === 'required');
  const strengths = rows.filter((r) => r.outcome === 'MET');
  const rampUp = rows.filter((r) => r.outcome !== 'MET');
  const requiredGaps = required.filter((r) => r.outcome === 'NOT MET');
  const requiredMet = required.filter((r) => r.outcome === 'MET').length;
  const list = (items: EvaluatedRequirement[], limit: number) => {
    const sorted = ordered(items);
    const shown = sorted.slice(0, limit).map((r) => brief(r.requirement));
    const more = sorted.length - shown.length;
    return shown.join('; ') + (more > 0 ? '; and ' + more + ' more' : '');
  };
  const sentences: string[] = [];
  if (!rows.length && !pitch)
    sentences.push(
      'No professional qualifications were identified for a qualification-fit assessment.',
    );
  else if (pitch)
    sentences.push(
      'Yes, James can do this job.' +
        (strengths.length
          ? ' He already meets ' +
            strengths.length +
            ' of ' +
            rows.length +
            ' listed qualifications' +
            (required.length
              ? ', including ' + requiredMet + ' of ' + required.length + ' required'
              : '') +
            '.'
          : ''),
    );
  else {
    const share = strengths.length / rows.length;
    sentences.push(
      (requiredGaps.length || share < 0.5 ? 'Good fit' : 'Strong fit') +
        ': meets ' +
        strengths.length +
        ' of ' +
        rows.length +
        ' listed qualifications' +
        (required.length ? ', including ' + requiredMet + ' of ' + required.length + ' required' : '') +
        '.',
    );
  }
  if (strengths.length) sentences.push('Strengths: ' + list(strengths, 6) + '.');
  if (rampUp.length) {
    sentences.push((pitch ? 'He will ramp up on: ' : 'Ramp-up areas: ') + list(rampUp, 4) + '.');
    if (pitch) sentences.push(PUBLIC_LEARNER_NOTE);
  }
  const clarification = publicClarification(result, !pitch);
  if (clarification) sentences.push(clarification);
  return sentences.join(' ');
}
