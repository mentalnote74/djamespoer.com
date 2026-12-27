import type { IdentityDatabase } from './workspace-access.ts';
import { EvaluationUnavailable } from './jd-contract.ts';
import type { EvaluatedRequirement, EvaluationTruth } from './jd-contract.ts';
import { incompleteInventory } from './jd-policy.ts';
import type { JdReasoner } from './jd-provider.ts';
import { supplementCoverage } from './jd-coverage.ts';

const stopwords = new Set('with the and for that using years year ability strong must have working required requirements equivalent experience professional will including least such their'.split(' '));
const namedTerms = [
  /\bAngular(?:\s+(?:v(?:ersion)?\s*)?\d+)?\b/gi, /\bNext\.?js\b/gi, /\bReact(?:\.?js|\s+Native)?\b/gi,
  /\b(?:TypeScript|JavaScript|RxJS|NgRx|WCAG|ARIA|WebGL|Rust)\b/gi,
  /\bSection\s+508\b/gi, /\b(?:bachelor(?:['’]s)?|master(?:['’]s)?|degree|certification)\b/gi,
];
// Search specific evidence for concepts whose wording often differs between the JD and LoT.
const evidenceQueries: [RegExp, string][] = [
  [/\b(?:front[- ]end|frontend)\b/i, '"front end" OR frontend'],
  [/\buser sessions?\b/i, '"user sessions" OR "user interviews" OR "usability sessions" OR "research sessions"'],
  [/\bwireframes?\b/i, 'wireframe*'],
  [/\bmid[- ]level\b/i, '("senior" OR "lead" OR "architect") AND ("front end" OR frontend)'],
  [/\bflexbox\b/i, 'flexbox'],
  [/\b(?:XSS|cross[- ]site scripting)\b/i, 'XSS OR "cross site scripting" OR "output encoding" OR "HTML sanitization" OR "plain text" OR "rendered as text"'],
  [/\b(?:triage|root[- ]cause)\b/i, 'triage OR "root cause" OR (QA AND defect*) OR (debug* AND regress*)'],
  [/\b(?:end[- ]to[- ]end|E2E)\b/i, '("end to end" AND test*) OR e2e OR Playwright OR Cypress OR Selenium OR Puppeteer OR (browser AND "smoke tests")'],
];
const reviewedQueries = {
  prototype_proof: [/\b(?:prototyp\w*|interaction design|figma)\b/i, 'Justinmind OR prototyp*'],
  testing_proof: [/\b(?:usability|user research)\b/i, 'moderate* OR usability OR interview*'],
  accessibility_proof: [/\b(?:accessibility|wcag|508)\b/i, 'remediat* OR WCAG OR "Section 508"'],
  delivery_proof: [/\b(?:delivery|deployment|release)\b/i, 'shipped OR deploy* OR release*'],
  approval_controls: [/\b(?:agents?|agentic|multi-agent|orchestration)\b/i, '(agent* OR orchestrat*) AND (approval* OR oversight OR gate*)'],
  current_practice: [/\b(?:Angular|React|TypeScript|JavaScript)\b/i, ''],
  reusable_patterns: [/\b(?:reusable|design systems?|component librar(?:y|ies))\b/i, '("design system" OR "shared component" OR "shared components" OR "component library")'],
  web_operations: [/\b(?:website operations|web operations|site maintenance|website management)\b/i, 'deployment* OR routing OR monitoring OR prerender*'],
} as const;
type Guidance = Parameters<JdReasoner['evaluate']>[4];

export function reviewedQueriesFor(posting: string, guidance: Guidance) {
  const queries: string[] = [];
  for (const [key, [pattern, query]] of Object.entries(reviewedQueries)) {
    if (!guidance?.some(rule => rule === key) || !pattern.test(posting)) continue;
    if (key === 'current_practice') {
      for (const tool of new Set(posting.toLowerCase().match(/\b(?:angular|react|typescript|javascript)\b/g)))
        queries.push(term(tool) + ' AND (production OR shipped OR deployed)');
    } else queries.push(query);
  }
  return queries;
}
const productionAngular = /\b(?:designed and built|shipped)\b.*\bdjamespoer\.com\b.*\bproduction Angular 22\b/i;
const bytes = (text: string) => new TextEncoder().encode(text).length;
const words = (line: string) => line.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
const term = (value: string) => '"' + words(value).join(' ') + '"';
const readRevision = (db: IdentityDatabase, workspace: string) => db.prepare(
  'SELECT digest FROM thingamajob_lot_lookup_revision WHERE workspace_id=?',
).bind(workspace).first<{ digest: string }>();

async function indexSnapshot(db: IdentityDatabase, workspace: string, digest: string, truths: EvaluationTruth[]) {
  if ((await readRevision(db, workspace))?.digest === digest) return;
  const rows = JSON.stringify(truths.map(({ truthId, statement }) => [truthId, statement]));
  await db.batch([
    db.prepare(`DELETE FROM thingamajob_lot_lookup_row WHERE workspace_id=? AND truth_id NOT IN
      (SELECT json_extract(value, '$[0]') FROM json_each(?))`).bind(workspace, rows),
    db.prepare(`INSERT INTO thingamajob_lot_lookup_row(workspace_id, truth_id, statement)
      SELECT ?, json_extract(value, '$[0]'), json_extract(value, '$[1]') FROM json_each(?) WHERE 1
      ON CONFLICT(workspace_id, truth_id) DO UPDATE SET statement=excluded.statement
      WHERE statement IS NOT excluded.statement`).bind(workspace, rows),
    db.prepare(`INSERT INTO thingamajob_lot_lookup_revision(workspace_id, digest) VALUES (?, ?)
      ON CONFLICT(workspace_id) DO UPDATE SET digest=excluded.digest`).bind(workspace, digest),
  ]);
}

export async function lookupLotEvidence(
  db: IdentityDatabase, workspace: string, digest: string, index: EvaluationTruth[], posting: string, guidance?: Guidance,
) {
  await indexSnapshot(db, workspace, digest, index);
  const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' });
  const lines = posting.split(/[\n;]+/u).flatMap((line) => Array.from(segmenter.segment(line), ({ segment }) => segment.trim()))
    .filter(Boolean);
  const exact = [...new Set([
    ...evidenceQueries.filter(([pattern]) => pattern.test(posting)).map(([, query]) => query),
    ...namedTerms.flatMap((pattern) => [...posting.matchAll(pattern)].map(([value]) => term(value))),
  ])].slice(0, 24);
  const text = lines.slice(0, 60).map((line) => [...new Set(words(line).filter((word) =>
    word.length >= 2 && !stopwords.has(word)))].slice(0, 20).map(term).join(' OR ')).filter(Boolean);
  // D1 limits binding and query counts. Group nearby clauses rather than dropping named terms.
  const extra = reviewedQueriesFor(posting, guidance);
  const queries = [...exact.map((query) => ({ query, weight: 5 })),
    ...[...new Set(text)].slice(0, 48).map((query) => ({ query, weight: 1 })),
    ...extra.map(query => ({ query, weight: 1 }))];
  const row = await db.prepare(`SELECT json_group_array(json_object(
    'weight', json_extract(q.value, '$.weight'),
    'ids', json((SELECT json_group_array(truth_id) FROM (
      SELECT r.truth_id FROM thingamajob_lot_lookup_fts
      JOIN thingamajob_lot_lookup_row r ON r.rowid=thingamajob_lot_lookup_fts.rowid
      JOIN thingamajob_lot_lookup_revision v ON v.workspace_id=r.workspace_id
      WHERE thingamajob_lot_lookup_fts MATCH json_extract(q.value, '$.query')
        AND r.workspace_id=? AND v.digest=?
      ORDER BY bm25(thingamajob_lot_lookup_fts), r.truth_id LIMIT 6
    )))
  )) AS matches FROM json_each(?) q`).bind(workspace, digest, JSON.stringify(queries)).first<{ matches: string }>();
  const matches = JSON.parse(row?.matches ?? '[]') as { ids: string[]; weight: number }[];
  if ((await readRevision(db, workspace))?.digest !== digest)
    throw new EvaluationUnavailable('lookup_snapshot_changed');
  const scores = new Map<string, number>();
  for (const { ids, weight } of matches) {
    ids.forEach((id, i) => scores.set(id, (scores.get(id) ?? 0) + weight / (i + 1)));
  }
  const facts = new Map(index.map((fact) => [fact.truthId, fact]));
  let size = 0;
  const selected: EvaluationTruth[] = [];
  // Reserve one candidate per named skill, then sample distinct clauses before global ranking.
  const choices = new Set<string>();
  // Keep current version proof in the compound requirement's shortlist. Luna still checks every qualifier.
  if (/\bAngular\s+(?:v(?:ersion)?\s*)?(?:1[89]|2[0-2])\s*\+/i.test(posting)) {
    const current = index.find(({ statement, qualifications }) => !qualifications.length && productionAngular.test(statement));
    if (current) choices.add(current.truthId);
  }
  for (const match of matches.slice(0, exact.length)) if (match.ids[0]) choices.add(match.ids[0]);
  if (extra.length) {
    for (const match of matches.slice(-extra.length)) if (match.ids[0]) choices.add(match.ids[0]);
  }
  for (let rank = 0; rank < 2; rank++) {
    for (const match of matches) if (match.ids[rank]) choices.add(match.ids[rank]);
  }
  for (const [id] of [...scores].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))) choices.add(id);
  for (const id of choices) {
    const fact = facts.get(id);
    if (!fact) continue;
    const cost = bytes(JSON.stringify(fact)) + 1;
    if (size + cost > 26_000 || selected.length === 88) continue;
    selected.push(fact);
    size += cost;
  }
  return selected;
}

function exactCredential(line: string, truths: EvaluationTruth[], index: number): EvaluatedRequirement | undefined {
  // Only this literal, standalone version requirement has a specific verified production anchor.
  // Scope, years, alternatives, or any other qualifiers stay with Luna.
  const angular = /^(?:[-•]\s*)?(?:(required|preferred)\s*:\s*)?(Angular\s+22)[.!]?$/i.exec(line);
  if (!angular) return;
  const evidence = truths.find(({ statement, qualifications }) => !qualifications.length &&
    productionAngular.test(statement));
  if (!evidence) return;
  return {
    id: 'lookup-' + (index + 1), requirement: angular[2], jdQuote: line,
    importance: angular[1]?.toLowerCase() === 'preferred' ? 'preferred' : angular[1] ? 'required' : 'unspecified',
    currentEvidenceRequired: true, outcome: 'MET', kind: 'professional_qualification', basis: 'supported',
    materialGaps: [], reasoning: 'Verified production Angular 22 delivery.',
    evidence: [{ truthId: evidence.truthId, quote: evidence.statement, relation: 'meets' }],
    question: null, publicWhy: null,
  };
}

export async function evaluateWithLotLookup(
  db: IdentityDatabase, workspace: string, digest: string, truths: EvaluationTruth[], posting: string,
  luna: JdReasoner, audit?: Parameters<JdReasoner['evaluate']>[3], guidance?: Parameters<JdReasoner['evaluate']>[4],
  recovery = false,
  preserveSourceLines = false,
) {
  const resolved: EvaluatedRequirement[] = [];
  // Removing a locally resolved credential would renumber all following jN citations.
  const remaining = preserveSourceLines ? posting : posting.split('\n').filter((line, index) => {
    const exact = exactCredential(line.trim(), truths, index);
    if (exact) resolved.push(exact);
    return !exact;
  }).join('\n').trim();
  if (!remaining) return { result: { requirements: resolved }, candidateCount: 0, localCount: resolved.length };
  const ranked = await lookupLotEvidence(db, workspace, digest, truths, remaining, guidance);
  const candidates = recovery ? supplementCoverage(remaining, truths, ranked) : ranked;
  const response = await luna.evaluate(remaining, candidates, incompleteInventory, audit, guidance, recovery) as {
    requirements?: EvaluatedRequirement[];
  };
  if (!Array.isArray(response.requirements)) throw new EvaluationUnavailable('lookup_ambiguous_result');
  return { result: { ...response, requirements: [...resolved, ...response.requirements] },
    candidateCount: candidates.length, localCount: resolved.length };
}
