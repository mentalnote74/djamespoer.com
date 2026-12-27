import { lookupLotEvidence } from './jd-lot-lookup.ts';
import { canonicalInventoryDigest } from './jd-policy.ts';
import { resumeEvidence } from './jd-resume.ts';
import type { EvaluationTruth } from './jd-contract.ts';
import type { PrivateGuidanceRule } from './private-evaluator-guidance.ts';
import { snapshot, type JdHarnessEnvironment } from './jd-harness.ts';
import { compare, google, index, jira } from './nightly-input.ts';
import { comparisonCases, easternDay, hash, learn, state, type Packet, type State } from './nightly-guidance.ts';

export const nightlyCron = '0 3,4 * * *';
// Reuse production's exact canonical filter and FTS retrieval. No provider call.
// Each saved query is scored independently so an improvement cannot hide a loss.
export async function replay(env: JdHarnessEnvironment, truths: EvaluationTruth[],
  prior: PrivateGuidanceRule[], candidate: PrivateGuidanceRule[]) {
  const digest = await canonicalInventoryDigest(truths);
  const facts = resumeEvidence(truths);
  const proof = [
    /oversight|approv|orchestrat/i, /production.*angular|angular.*production/i,
    /design system|shared component|component library/i, /deployment|routing|monitoring/i,
    /Justinmind|prototyp/i, /usability|interviews|moderated/i,
    /WCAG|Section 508|remediat/i, /shipped|deployed|release/i,
  ];
  for (const [i, [, posting]] of comparisonCases.entries()) {
    const score = async (rules: PrivateGuidanceRule[]) => {
      const matches = await lookupLotEvidence(env.IDENTITY_DB, env.TEST_REFERENCE_WORKSPACE!, digest, facts, posting, rules);
      return matches.slice(0,10).filter(t => !t.qualifications.length && proof[i].test(t.statement)).length;
    };
    const before = await score(prior);
    if (await score(candidate) < before) throw Error('retrieval-regression');
  }
}
const sources = { google, index, compare, jira, snapshot, replay };

export async function update(env: JdHarnessEnvironment, day: string, io = sources) {
  const { current, save } = await state(env);
  if (current.paused) return;
  if (current.pending?.length) {
    await io.jira(env, 'James, which new claims can you confirm in private QA rows ' + current.pending.join(', ') +
      '? The updater left them out of the Library of Truth.');
    await save({ ...current, pending: [] });
    return update(env, day, io);
  }
  if (current.day && current.day >= day) return;
  const reader = await io.google(env);
  const candidates = await io.index(reader);
  const fresh = candidates.filter(entry => !current.seen[entry.key]);
  if (current.active && !fresh.length) return;
  const returns = fresh.length ? await io.jira(env) : [];
  const seen = { ...current.seen };
  const failures: number[] = [], packets: Packet[] = [];
  for (const entry of fresh) {
    if (seen[entry.key]) continue;
    try {
      packets.push(await io.compare(env, reader, entry, returns));
      seen[entry.key] = day;
    } catch { failures.push(entry.row); }
  }
  if (failures.length) await io.jira(env, 'Evaluator comparison failed for private QA rows ' +
    failures.join(', ') + '. Check the original, exact final file and issuer revision. Held for next run.');
  if (current.active && !packets.length) return;
  // Import only the protected consumer projection. It already applies owner reviews,
  // supersessions and historical/private exclusions. Never write a reviewer edit into D1.
  const canonical = await io.snapshot(env);
  const facts = await Promise.all(canonical.map(t => hash(JSON.stringify(t))));
  const prev = current.active?.rules ?? [];
  const { rules, changes, questions, blocked } = learn(prev, packets, canonical.map(t => t.statement));
  await io.replay(env, canonical, prev, rules);
  const revision = await hash(JSON.stringify(rules));
  const summary = {
    rulesAdded: rules.length - prev.length,
    factsAdded: current.active ? facts.filter(id => !current.facts.includes(id)).length : 0,
    averageChanges: packets.length ? Number((changes/packets.length).toFixed(2)) : 0,
    packets: packets.length, blocked,
  };
  const next: State = { active: { rules, revision }, day, facts, seen, summary, pending: questions,
    previous: current.active?.revision === revision ? current.previous : current.active };
  await save(next);
  console.log(JSON.stringify({ event:'evaluator-update', day, ...summary }));
  if (questions.length) await update(env, day, io);
  return summary;
}

async function run(env: JdHarnessEnvironment, day: string) {
  try { return await update(env, day); }
  catch {
    try { await jira(env, 'Evaluator updater failed. Check private bindings, source access and regression tests. Inspect the active revision before retrying.'); }
    catch { console.error('Evaluator alert delivery failed'); }
    throw Error('Evaluator updater failed');
  }
}
export async function scheduledUpdate(env: JdHarnessEnvironment, utc: number) {
  const day = easternDay(utc);
  if (day && env.FEEDBACK_ENABLED === 'true' && env.DOTTIE_DATA_MODE === 'PROD') await run(env, day);
}

export async function rollback(env: JdHarnessEnvironment) {
  const { current, save } = await state(env);
  if (current.paused || !current.active) return;
  await save({ ...current, active:current.previous, previous:current.active, paused:true });
}

// A dedicated operator capability accepts no facts, addresses, prompts, rules or files.
export async function control(request: Request, env: JdHarnessEnvironment) {
  const token = /^Bearer ([A-Za-z0-9_-]{43,128})$/.exec(request.headers.get('Authorization') ?? '')?.[1];
  if (!token || env.FEEDBACK_ENABLED !== 'true' || env.DOTTIE_DATA_MODE !== 'PROD' ||
      request.method !== 'POST' || await hash(token) !== env.FEEDBACK_CONTROL_SHA256)
    return new Response(null,{status:404});
  try {
    const action = request.headers.get('X-Feedback-Action');
    if (action === 'rollback') await rollback(env);
    else if (action === 'bootstrap') {
      if (!(await state(env)).current.active) {
        // Leave tonight's scheduled slot available after the first daytime run.
        await run(env, '0000-00-00');
      }
    } else if (action === 'resume') {
      const { current, save } = await state(env);
      if (current.paused) await save({ ...current, paused:false });
    } else return new Response(null,{status:400});
    const { current } = await state(env);
    return Response.json({ revision: current.active?.revision, paused: !!current.paused, summary:current.summary },
      { headers: { 'Cache-Control':'no-store' } });
  } catch { return new Response(null,{status:503}); }
}
