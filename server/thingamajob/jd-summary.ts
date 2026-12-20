import type { RoleEvaluation, EvaluatedRequirement, EvaluationTruth } from './jd-contract.ts';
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

const destinations = [
  { id: 'exl', label: 'EXL LifePRO', href: '/case-studies/exl', match: /\b(?:EXL|LifePRO)\b/i },
  { id: 'tcc', label: 'TCC Software Solutions', href: '/case-studies/tcc', match: /\b(?:TCC|Ascend|Oregon|Vertex)\b/i },
  { id: 'ips', label: 'Indianapolis Public Schools', href: '/case-studies/ips', match: /\b(?:Indianapolis Public Schools|IPS|PowerSchool)\b/i },
  { id: 'dr', label: 'Dreyer & Reinbold', href: '/case-studies/dr', match: /\b(?:Dreyer & Reinbold|D&R|dealership)\b/i },
  { id: 'swv', label: 'Shady White Van', href: '/case-studies/shady-white-van', match: /\bShady White Van\b/i },
  { id: 'creative-town', label: 'Creative Town', href: '/case-studies/creative-town', match: /\bCreative Town\b/i },
  { id: 'buildometer', label: 'Buildometer', href: '/buildometer', match: /\bBuildometer\b/i },
  { id: 'djamespoer', label: 'djamespoer.com', href: '/work/djamespoer', match: /\bdjamespoer\.com\b/i },
] as const;

type DestinationId = (typeof destinations)[number]['id'];
interface EvidenceLink {
  id: DestinationId;
  label: string;
  href: string;
}
interface EvaluationStrength {
  text: string;
  why: string | null;
  evidence: EvidenceLink[];
}

function evidenceLinks(row: EvaluatedRequirement, statements: ReadonlyMap<string, string>): EvidenceLink[] {
  const counts = new Map<DestinationId, number>();
  const supportingIds = new Set(
    row.evidence.filter((citation) => citation.relation === 'meets').map((citation) => citation.truthId),
  );
  for (const truthId of supportingIds) {
    const statement = statements.get(truthId);
    if (!statement) continue;
    const destination = destinations.find(({ match }) => match.test(statement));
    if (destination) counts.set(destination.id, (counts.get(destination.id) ?? 0) + 1);
  }
  return destinations
    .filter(({ id }) => counts.has(id))
    .sort((a, b) => counts.get(b.id)! - counts.get(a.id)!)
    .slice(0, 3)
    .map(({ id, label, href }) => ({ id, label, href }));
}

/** Structured public pitch (SCRUM-195) so the widget renders real lists, never parsed prose. */
export interface EvaluationCard {
  verdict: string;
  met: number;
  checked?: number;
  strengths: EvaluationStrength[];
  learnerNote: string;
  clarification?: string;
  jobTitle: string;
  company: string;
}

export function evaluationCard(
  result: RoleEvaluation,
  truths: readonly EvaluationTruth[] = [],
): EvaluationCard {
  const statements = new Map(truths.map((truth) => [truth.truthId, truth.statement]));
  const strengths = result.requirements
    .filter((row) => row.outcome === 'MET' && isQualificationRequirement(row))
    .map((row) => ({
      row,
      strength: {
        text: brief(row.requirement),
        why: row.publicWhy ?? null,
        evidence: evidenceLinks(row, statements),
      },
    }))
    .sort((a, b) =>
      Number(b.row.importance === 'required') - Number(a.row.importance === 'required') ||
      Number(!!b.strength.why && b.strength.evidence.length > 0) -
        Number(!!a.strength.why && a.strength.evidence.length > 0) ||
      rank(a.row) - rank(b.row),
    )
    .map(({ strength }) => strength);
  const clarification = publicClarification(result, false);
  return {
    verdict: 'Yes, James can do this job.',
    met: strengths.length,
    ...(result.checked === undefined ? {} : { checked: result.checked }),
    strengths,
    learnerNote: PUBLIC_LEARNER_NOTE,
    jobTitle: result.jobTitle ?? '',
    company: result.company ?? '',
    ...(clarification ? { clarification } : {}),
  };
}

// Only real logistics conflicts or a genuinely ambiguous JD reach the reader; questions
// about the candidate's own proficiency never do. The public pitch and card (SCRUM-239)
// never ask about qualifications.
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
 * always yes, and only evidence-backed strengths appear in the public pitch. */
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
  else if (pitch) {
    sentences.push('Yes, James can do this job.');
    if (result.checked !== undefined && result.checked > 0) {
      sentences.push(`Qualifications backed by his work: ${strengths.length} of ${result.checked} checked.`);
    } else if (strengths.length === 1)
      sentences.push("1 of this role's qualifications is backed by his work.");
    else if (strengths.length > 1)
      sentences.push(`${strengths.length} of this role's qualifications are backed by his work.`);
  }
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
  if (pitch) sentences.push(PUBLIC_LEARNER_NOTE);
  else if (rampUp.length) sentences.push('Ramp-up areas: ' + list(rampUp, 4) + '.');
  const clarification = publicClarification(result, !pitch);
  if (clarification) sentences.push(clarification);
  return sentences.join(' ');
}
