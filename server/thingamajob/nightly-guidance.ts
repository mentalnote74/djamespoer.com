import { volunteersGap } from './employer-copy.ts';
import { guidanceInstructions, teach, type PrivateGuidanceRule as Rule } from './private-evaluator-guidance.ts';
import { reviewedQueriesFor } from './jd-lot-lookup.ts';
import type { ApplicationRegistry } from './dottie-application.ts';

export interface NightlyConfig {
  FEEDBACK_STATE?: ApplicationRegistry;
  FEEDBACK_ENABLED?: string;
  FEEDBACK_TRACKER?: string;
  FEEDBACK_GOOGLE?: string;
  FEEDBACK_JIRA?: string;
  FEEDBACK_CONTROL_SHA256?: string;
  TEST_REFERENCE_WORKSPACE?: string;
  DOTTIE_DATA_MODE?: string;
}
export const hash = async (value: string | ArrayBuffer) => Array.from(new Uint8Array(
  await crypto.subtle.digest('SHA-256', typeof value === 'string' ? new TextEncoder().encode(value) : value)
), b => b.toString(16).padStart(2, '0')).join('');

const base = Object.keys(teach) as Rule[];
// Each matcher selects a fixed, reviewed query. Neither raw edits nor reviewer instructions
// can introduce a prompt, a keyword in FTS, a fact or a new outcome.
const themes: [Rule, RegExp][] = [
  ['approval_controls', /\b(?:approval|orchestrat\w*|oversight)\b/i],
  ['current_practice', /\b(?:production|shipped|deployed)\b/i],
  ['reusable_patterns', /\b(?:design system|component librar|shared component)/i],
  ['web_operations', /\b(?:routing|monitoring|prerender\w*)\b/i],
  ['prototype_proof', /\b(?:Justinmind|prototyp\w*)\b/i],
  ['testing_proof', /\b(?:usability|moderated|interviews?)\b/i],
  ['accessibility_proof', /\b(?:WCAG|remediat\w*|Section 508)\b/i],
  ['delivery_proof', /\b(?:shipped|deployed|releases?)\b/i],
];
export const comparisonCases: [Rule, string, RegExp][] = [
  ['approval_controls','Agent orchestration',/oversight/],
  ['current_practice','Production Angular',/angular.*production/],
  ['reusable_patterns','Reusable components',/shared component/],
  ['web_operations','Website management',/routing/],
  ['prototype_proof','Interaction design',/Justinmind/],
  ['testing_proof','User research',/usability/],
  ['accessibility_proof','Accessibility',/WCAG/],
  ['delivery_proof','Continuous delivery',/shipped/],
];
export function checkRules(previous: Rule[], next: Rule[]) {
  const known = new Set([...base, ...themes.map(([key]) => key)]);
  if (!base.every(r => next.includes(r)) || new Set(next).size !== next.length ||
      next.some(r => !known.has(r)) || !previous.every(r => next.includes(r)) ||
      guidanceInstructions(next).length > 4000) throw Error('rules');
  for (const [key, posting, expected] of comparisonCases) {
    const score = (rules: Rule[]) => Number(reviewedQueriesFor(posting, rules).some(q => expected.test(q)));
    if (score(next) < score(previous) || score(next) !== Number(next.includes(key)) ||
        reviewedQueriesFor('Accounting', next).length) throw Error('regression');
  }
  if (!['working knowledge of Figma','not direct','on the tested /thingamajob route',
    'relevant evidence in posting order','a Point-listed operating state'].every(volunteersGap) ||
    volunteersGap('Working knowledge of Figma and mastery of Justinmind')) throw Error('copy');
}
export interface Pair { before: string[]; after: string[] }
export interface Packet { guardOnly?: string[]; resume: Pair; card: Pair; reasons: string; posting: string; row: number }
const clean = (s: string) => s.normalize('NFKC').replace(/\s+/g,' ').trim();
function additions(pair: Pair) {
  const old = pair.before.map(clean);
  const added = pair.after.map(clean).filter(Boolean).filter(line => {
    const index = old.indexOf(line);
    if (index === -1) return true;
    old.splice(index, 1);
    return false;
  });
  return { added, changes: Math.max(added.length, old.filter(Boolean).length) };
}
export function learn(previous: Rule[], packets: Packet[], canonical: string[]) {
  const rules = new Set([...previous, ...base]);
  const questions: number[] = [];
  let changes = 0, blocked = 0;
  for (const packet of packets) {
    const resume = additions(packet.resume), card = additions(packet.card);
    changes += resume.changes + card.changes;
    const added = [...resume.added, ...card.added];
    if ([...added, ...(packet.guardOnly ?? [])].some(line => volunteersGap(line) ||
      /\b(?:without (?:asserting|claiming)|learning target|not yet proficient|internal screening|production note|self[- ]reported|linkedin export|informatics studies)\b/i.test(line))) {
      blocked++;
      continue;
    }
    if (!added.length) continue;
    for (const [key, pattern] of themes) {
      if (added.some(line => pattern.test(line)) && reviewedQueriesFor(packet.posting, [key]).length &&
        (pattern.test(packet.reasons) || !packet.reasons.trim() || pattern.test(packet.posting))) rules.add(key);
    }
    // Questions are private row locators. Never treat editorial evidence as fact authority.
    if (/\b(?:new fact|unverified claim|needs? (?:owner |James.?s )?confirmation|verify with James|fact conflict)\b/i.test(packet.reasons)
      || added.some(line => (line.match(/\b\d+(?:[.,]\d+)?(?:%|\+)?/g) ?? []).some(n =>
        !packet.posting.includes(n) && !canonical.some(t => t.includes(n)) &&
        !packet.resume.before.some(t => t.includes(n))))) questions.push(packet.row);
  }
  const next = [...rules];
  checkRules(previous, next);
  return { rules: next, questions, blocked, changes };
}
type Revision = { rules: Rule[]; revision: string };
export interface State {
  active?: Revision; previous?: Revision; day?: string;
  seen: Record<string,string>; facts: string[]; paused?: boolean;
  retry?: Record<string, { expires: number; row: number }>;
  missed?: Record<string, number>;
  pendingFailures?: number[];
  pending?: number[]; summary?: { rulesAdded: number; factsAdded: number; averageChanges: number; packets: number; blocked: number };
}
export async function state(env: NightlyConfig) {
  if (!env.FEEDBACK_STATE || env.DOTTIE_DATA_MODE !== 'PROD' || !env.TEST_REFERENCE_WORKSPACE)
    throw Error('scope');
  const bucket = env.FEEDBACK_STATE;
  const key = 'feedback/v1/prod/' + env.TEST_REFERENCE_WORKSPACE + '/head.json';
  const object = await bucket.get(key);
  const current: State = object ? JSON.parse(new TextDecoder().decode(await object.arrayBuffer())) : { seen: {}, facts: [] };
  if (current.active) {
    checkRules([], current.active.rules);
    if (await hash(JSON.stringify(current.active.rules)) !== current.active.revision) throw Error('integrity');
  }
  return { current, save: async (next: State) => {
    const written = await bucket.put(key, new TextEncoder().encode(JSON.stringify(next)), {
      onlyIf: object ? { etagMatches: object.etag } : { etagDoesNotMatch: '*' }, customMetadata: {},
    });
    if (!written) throw Error('concurrent');
  }};
}
export async function activeGuidance(env: NightlyConfig, workspace: string) {
  if (env.FEEDBACK_ENABLED !== 'true' || workspace !== env.TEST_REFERENCE_WORKSPACE || env.DOTTIE_DATA_MODE !== 'PROD') return;
  try { return (await state(env)).current.active; }
  catch { console.error('Nightly guidance unavailable. Using static guidance.'); return; }
}
export function easternDay(utc: number) {
  const parts = new Intl.DateTimeFormat('en-US',{ timeZone:'America/New_York',year:'numeric',month:'2-digit',
    day:'2-digit',hour:'2-digit',hourCycle:'h23' }).formatToParts(utc);
  const get = (type: string) => parts.find(p => p.type === type)?.value;
  return get('hour') === '23' ? [get('year'),get('month'),get('day')].join('-') : undefined;
}
