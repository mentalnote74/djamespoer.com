import { test } from 'node:test';
import assert from 'node:assert/strict';
import { greenhouse } from './greenhouse.ts';
import { lever } from './lever.ts';
import { ashby } from './ashby.ts';
import { match } from './questions.ts';
const pdf = new Blob(['%PDF-fixture']);
const fixtures = {
  greenhouse: greenhouse([
    { label: 'Name', required: true, fields: [{ name: 'name', type: 'input_text' }] },
    {
      label: 'CV',
      required: true,
      fields: [
        { name: 'resume', type: 'input_file' },
        { name: 'resume_text', type: 'textarea' },
      ],
    },
  ]),
  lever: lever([
    { name: 'name', type: 'text', label: 'Name', required: true },
    { name: 'resume', type: 'file', required: true, label: 'CV' },
  ]),
  ashby: ashby([
    { field: { path: 'name', type: 'String' }, isRequired: true },
    { field: { path: '_systemfield_resume', type: 'File' }, isRequired: true },
  ]),
};
for (const [name, questions] of Object.entries(fixtures)) {
  test(name + ' uses exact field keys and the supplied PDF', () => {
    const result = match(questions, { name: 'A' }, pdf);
    assert.equal(result.status, 'ready');
    assert.deepEqual(
      result.fields.map((f) => f.value),
      ['A', pdf],
    );
    for (const input of [{ Name: 'A' }, { name: '   ' }, Object.create({ name: 'A' })])
      assert.deepEqual(match(questions, input, pdf).missing, ['name']);
  });
}
test('reject duplicate keys and report every unsupported or unanswered required field', () => {
  const questions = lever([
    { name: 'x', label: 'X', type: 'date', required: true },
    { name: 'y', label: 'Y', type: 'radio', options: ['a'], required: true },
  ]);
  assert.deepEqual(match(questions, { x: 'today', y: 'b' }, pdf).missing, ['x', 'y']);
  assert.equal(match([...questions, ...questions], {}, pdf).status, 'blocked');
});
test('preserve approved false and zero', () => {
  const questions = ashby([
    { field: { path: 'a', type: 'Boolean' }, isRequired: true },
    { field: { path: 'b', type: 'Number' }, isRequired: true },
  ]);
  assert.deepEqual(
    match(questions, { a: false, b: 0 }, pdf).fields.map((f) => f.value),
    [false, 0],
  );
});

test('required resume cannot be missing or empty on any supported form', () => {
  for (const questions of Object.values(fixtures)) {
    for (const file of [undefined, null, new Blob([])]) {
      const result = match(questions, { name: 'A' }, file);
      assert.equal(result.status, 'needs_answers');
      assert.deepEqual(result.missing, [questions[1].id]);
    }
  }
});
