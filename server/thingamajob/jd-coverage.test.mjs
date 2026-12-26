import test from 'node:test';
import assert from 'node:assert/strict';
import { approvedLookup, supplementCoverage } from './jd-coverage.ts';
import { openAiReasoner } from './jd-provider.ts';

test('recovery requires matching server approval, inventory and managed posting', () => {
  const revision = 'a'.repeat(64);
  const posting = 'b'.repeat(64);
  const other = 'c'.repeat(64);
  const binding = revision + ':' + posting;
  assert.equal(approvedLookup(binding, revision, posting), true);
  assert.equal(approvedLookup(binding, revision, other), false);
  assert.equal(approvedLookup(binding, other, posting), false);
  assert.equal(approvedLookup(binding, revision), false);
  for (const invalid of [undefined, '', '*', binding + ':', binding + (':' + other).repeat(3)])
    assert.equal(approvedLookup(invalid, revision, posting), false);
});

test('coverage adds evidence from outside FTS without changing ranked facts or qualifications', () => {
  const fact = statement => ({ truthId: crypto.randomUUID(), statement, state: 'accepted', qualifications: ['limited'] });
  const first = fact('Client-side components');
  const api = fact('Designed and built server-side APIs for inventory.');
  const asyncWork = fact('Used switchMap for observable cancellation.');
  const noise = fact('Designed a dashboard.');
  const eligible = [noise, asyncWork, first, api];
  const result = supplementCoverage('Full-stack role with reactive programming', eligible, [first]);
  assert.deepEqual(result, [first, asyncWork, api]);
  assert.deepEqual(supplementCoverage('Full-stack role', eligible, [api]), [api]);
  assert.deepEqual(supplementCoverage('Unrelated role', eligible, []), []);
});

test('expanded byte limit remains strict, preserves input, and allows one incomplete call only', async t => {
  const posting = 'ü'.repeat(15000);
  const truths = Array.from({length: 80}, (_, i) => ({
    truthId: String(i), statement: 'e'.repeat(300), state: 'accepted', qualifications: [],
  }));
  const transport = t.mock.fn(async (_, request) => {
    const bytes = Buffer.byteLength(request.body);
    assert.ok(bytes > 64000 && bytes <= 96000);
    const body = JSON.parse(request.body);
    assert.equal(body.max_output_tokens, 12000);
    const input = JSON.parse(body.input);
    assert.equal(input.jobDescription.sourceLines[0].text, posting);
    assert.equal(input.canonicalTruths.length, truths.length);
    return Response.json({ status: 'incomplete', model: body.model, incomplete_details: {reason:'max_output_tokens'} });
  });
  const evaluator = openAiReasoner('fixture', 'gpt-6-luna', transport, true);
  const attempt = (jd, recovery) => evaluator.evaluate(jd, truths, undefined, undefined, [], recovery);
  await assert.rejects(attempt(posting, false), e => e.code === 'lookup_prompt_budget');
  await assert.rejects(attempt('界'.repeat(24000), true), e => e.code === 'lookup_prompt_budget');
  assert.equal(transport.mock.callCount(), 0);
  await assert.rejects(attempt(posting, true), e => e.code === 'provider_incomplete');
  await assert.rejects(attempt(posting, true), e => e.code === 'lookup_call_budget');
  assert.equal(transport.mock.callCount(), 1);
});
