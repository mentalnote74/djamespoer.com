import { EvaluationUnavailable, type EvaluationTruth } from './jd-contract.ts';

// A private Worker binding contains one pinned inventory digest and up to three
// normalized posting digests, colon-separated. No client-supplied budget.
export function approvedLookup(binding: string | undefined, inventory: string, posting?: string) {
  if (!posting || typeof binding !== 'string' || binding.length > 259) return false;
  const [revision, ...allowed] = binding.split(':');
  return allowed.length >= 1 && allowed.length <= 3 && revision === inventory &&
    [revision, ...allowed].every(value => /^[a-f0-9]{64}$/.test(value)) && allowed.includes(posting);
}

// Retrieval hints only. The evaluator still decides scope, attribution and fit.
// A match on the left enables a search of all eligible statements on the right.
const capabilities: [RegExp, RegExp][] = [
  [/reactive programming|rxjs|observables?/i, /switchMap|exhaustMap|cancel(?:ling|led)? stale|unsubscribe/i],
  [/data (?:tables?|grids?)|pagination|tables and filters|\btables\b/i, /pagination|cell templates|sortable columns/i],
  [/ci\s*\/\s*cd|continuous integration|build pipelines?/i, /github actions|gitlab ci|jenkins|azure pipelines|ci\/cd pipeline/i],
  [/technical guidance|mentor|coach(?:ing)? developers/i, /technical guidance|mentored|trained (?:software )?developers/i],
  [/cross.browser/i, /cross.browser/i],
  [/wcag|accessibility standards/i, /wcag 2\.2/i],
  [/unit tests?|component test/i, /testbed|vitest|jest\b|jasmine/i],
  [/dependency injection|angular architecture/i, /dependency injection/i],
  [/agile|scrum/i, /agile.{0,12}scrum|scrum teams/i],
  [/design systems?|component librar/i, /design system|component librar/i],
  [/\bfigma\b/i, /\bfigma\b/i],
  [/\bforms?\b/i, /forms?.{0,65}(?:validation|conditional|fields)|validation.{0,60}forms/i],
  [/back.end|backend|technology stack|full.stack|server.side|\bapis?\b/i,
    /(?:built|implemented|deployed).{0,85}(?:server.side|worker|backend).{0,60}\bapis?\b/i],
  [/ownership|leadership|product engineer/i, /(?:engineer|architect|developer|designer).{0,90}(?:beginning|started|since).{0,40}\d{4}/i],
  [/ownership|product engineer/i, /(?:product owner|lead engineer).{0,50}\d{4}.{0,5}present/i],
  [/leverage|trade.offs?|efficien|speed and quality/i, /(?:avoided|prevented|eliminated)\s.{0,90}(?:rewrite|migration|manual work)/i],
  [/automat|leverage|efficien|operational tasks/i, /(?:reduced|cut|shortened).{0,90}(?:days|hours).{0,65}(?:minutes|seconds)/i],
  [/merchant|commerce|catalog|pricing/i, /(?:inventory|pricing|catalog).{0,60}(?:presentation|website|storefront)/i],
  [/dashboard|data visualization/i, /designed.{0,80}dashboard/i],
  [/workflow|business software/i, /(?:custom|client.specific).{0,80}workflows?/i],
  [/usability|research|user testing/i, /(?:moderated|conducted).{0,70}(?:usability|research|interview)/i],
  [/wireframes?|prototyp/i, /(?:interactive|high.fidelity).{0,60}(?:wireframes?|prototyp)/i],
  [/\breact\b/i, /(?:built|shipped|used).{0,100}\breact\b/i],
];

export function supplementCoverage(posting: string, eligible: EvaluationTruth[], ranked: EvaluationTruth[]) {
  const selected = new Map(ranked.map(fact => [fact.truthId, fact]));
  for (const [need, proof] of capabilities) {
    if (!need.test(posting)) continue;
    // Two examples allow complementary implementations without letting one
    // common term consume the budget. Preserve full statements and qualifiers.
    const options = eligible.filter(fact => proof.test(fact.statement));
    options.sort((a, b) => {
      const concrete = /\b(?:built|created|implemented|provided|used|shipped|designed|worked|ran|runs|moderated)\b/i;
      return Number(concrete.test(b.statement)) - Number(concrete.test(a.statement)) ||
        a.truthId.localeCompare(b.truthId);
    });
    for (const fact of options.slice(0, 2)) selected.set(fact.truthId, fact);
  }
  if (selected.size > 128) throw new EvaluationUnavailable('lookup_prompt_budget');
  return [...selected.values()];
}
