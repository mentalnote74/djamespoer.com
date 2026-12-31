import test from 'node:test';
import assert from 'node:assert/strict';
import { openAiReasoner } from './jd-provider.ts';
import { teach } from './private-evaluator-guidance.ts';

const facts = Array.from({ length: 88 }, (_, i) => ({
  truthId: crypto.randomUUID(),
  statement: ('Example fact ' + i + ' ').padEnd(157, 'e'),
  state: 'accepted',
  qualifications: ['Example qualification ' + i],
}));
const guidance = Object.keys(teach);
function fixture(length) {
  const lines = Array.from(
    { length: 260 },
    (_, i) => 'Example role ' + i + ' — retains “quoted” details.',
  );
  const prefix = lines.join('\n') + '\n';
  return prefix + 'Z'.repeat(length - prefix.length - 4) + ' END';
}

for (const length of [12288, 13600])
  test('lossless bounded lookup for ' + length + ' characters', async (t) => {
    const posting = fixture(length);
    assert.equal(posting.length, length);
    assert.ok(Buffer.byteLength(JSON.stringify(facts)) <= 26000);
    const lines = posting.split('\n');
    const transport = t.mock.fn(async (_, request) => {
      const body = JSON.parse(request.body);
      const bytes = Buffer.byteLength(request.body);

      assert.ok(bytes <= 64000);
      assert.equal(body.max_output_tokens, 8192);
      assert.equal(body.store, false);
      const input = JSON.parse(body.input);
      const originalBytes = Buffer.byteLength(
        JSON.stringify({
          ...body,
          instructions: body.instructions.split('\nCompact input only:')[0],
          input: JSON.stringify({
            canonicalTruths: facts.map((fact, i) => ({ ...fact, truthId: 't' + (i + 1) })),
            evaluationContext: input.evaluationContext,
            jobDescription: { sourceLines: lines.map((text, i) => ({ id: 'j' + (i + 1), text })) },
          }),
        }),
      );
      assert.ok(originalBytes > 64000);

      assert.deepEqual(
        input.jobDescription.sourceLines,
        lines.map((s, i) => ['j' + (i + 1), s]),
      );
      assert.deepEqual(
        input.canonicalTruths,
        facts.map((f, i) => ['t' + (i + 1), f.statement, f.state, f.qualifications]),
      );
      assert.ok(body.instructions.includes(teach.exact_sources));
      const result = {
        requirements: [{ jdQuote: 'j' + lines.length, evidence: [{ truthId: 't88' }] }],
      };
      return Response.json({
        model: body.model,
        status: 'completed',
        usage: {},
        output: [
          { type: 'message', content: [{ type: 'output_text', text: JSON.stringify(result) }] },
        ],
      });
    });
    const engine = openAiReasoner('fixture', 'gpt-6-luna', transport, true, [lines.length]);
    const r = await engine.evaluate(posting, facts, undefined, undefined, guidance);
    assert.equal(r.requirements[0].jdQuote, lines.at(-1));
    assert.equal(r.requirements[0].sourceLine, lines.length);
    assert.equal(r.requirements[0].evidence[0].quote, facts.at(-1).statement);
    assert.equal(r.requirements[0].evidence[0].truthId, facts.at(-1).truthId);
    await assert.rejects(
      engine.evaluate(posting, facts, undefined, undefined, guidance),
      (e) => e.code === 'lookup_call_budget',
    );
    assert.equal(transport.mock.callCount(), 1);
  });

for (const recovery of [false, true])
  test(
    'lookup preserves normal format and enforces byte and call caps, recovery=' + recovery,
    async (t) => {
      const source = recovery ? 'é'.repeat(30000) : 'A short example job posting for a test role.';
      const transport = t.mock.fn(async (_, request) => {
        const bytes = Buffer.byteLength(request.body);
        assert.ok(bytes <= (recovery ? 96000 : 64000));
        if (recovery) assert.ok(bytes > 64000);
        const payload = JSON.parse(request.body);
        assert.equal(payload.max_output_tokens, recovery ? 12000 : 8192);
        assert.ok(!payload.instructions.includes('Compact input only:'));
        const input = JSON.parse(payload.input);
        assert.deepEqual(input.jobDescription.sourceLines, [{ id: 'j1', text: source }]);
        assert.deepEqual(input.canonicalTruths, [{ ...facts[0], truthId: 't1' }]);
        return Response.json({ model: payload.model, status: 'incomplete' });
      });
      const engine = openAiReasoner('fixture', 'gpt-6-luna', transport, true);
      const run = (jd) => engine.evaluate(jd, [facts[0]], undefined, undefined, [], recovery);
      await assert.rejects(
        run('界'.repeat(recovery ? 33000 : 22000)),
        (e) => e.code === 'lookup_prompt_budget',
      );
      assert.equal(transport.mock.callCount(), 0);
      await assert.rejects(run(source), (e) => e.code === 'provider_incomplete');
      await assert.rejects(run(source), (e) => e.code === 'lookup_call_budget');
      assert.equal(transport.mock.callCount(), 1);
    },
  );
