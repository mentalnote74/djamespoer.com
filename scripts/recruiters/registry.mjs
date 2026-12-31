// Local only. The checkout receives reviewed public fields only. Never use a lead export here.
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import assert from 'node:assert/strict';

const registry = new URL('../../content/pages/recruiters.json', import.meta.url);
const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
const digest = (record) => createHash('sha256').update(JSON.stringify(record)).digest('hex');
const records = read(registry);
const [action = 'check', file, expected] = process.argv.slice(2);
const text = (value) => typeof value === 'string' && value.trim() && !/[<>@]|https?:/i.test(value);
function validate(record) {
  assert.deepEqual(Object.keys(record).sort(), [
    'action',
    'agency',
    'capabilities',
    'code',
    'examples',
    'headline',
    'introduction',
    'revision',
    'sections',
  ]);
  assert(/^agy-[a-f0-9]{32}$/.test(record.code));
  assert(Number.isSafeInteger(record.revision) && record.revision > 0);
  assert([record.agency, record.headline, record.introduction, record.action].every(text));
  for (const [list, allowed] of [
    [record.capabilities, ['engineering', 'architecture', 'ux', 'delivery', 'accessibility']],
    [record.examples, ['exl', 'tcc', 'ips', 'dr']],
  ]) {
    assert(Array.isArray(list) && list.length && new Set(list).size === list.length);
    assert(list.every((id) => allowed.includes(id)));
  }
  assert(Array.isArray(record.sections));
  for (const section of record.sections) {
    assert.deepEqual(Object.keys(section).sort(), ['heading', 'text']);
    assert(text(section.heading) && text(section.text));
  }
}
function check() {
  const seen = new Set();
  for (const { approval, ...page } of records) {
    validate(page);
    assert.equal(approval, digest(page), 'Review changed recruiter copy again');
    assert(!seen.has(page.code), 'Duplicate recruiter code');
    seen.add(page.code);
  }
}
check();
if (import.meta.main && action !== 'check') {
  assert(
    file && !resolve(file).startsWith(process.cwd() + sep),
    'Keep one public-copy draft per agency outside the checkout',
  );
  if (action === 'reserve') {
    writeFileSync(
      file,
      JSON.stringify(
        {
          code: 'agy-' + randomBytes(16).toString('hex'),
          revision: 1,
          agency: '',
          headline: '',
          introduction: '',
          capabilities: ['engineering', 'ux', 'architecture', 'accessibility', 'delivery'],
          examples: ['exl', 'tcc', 'ips', 'dr'],
          sections: [],
          action: 'Let’s discuss your client needs',
        },
        null,
        2,
      ),
      { flag: 'wx', mode: 0o600 },
    );
  } else {
    const page = read(file);
    validate(page);
    const previous = records.findIndex((item) => item.code === page.code);
    const approval = digest(page);
    const clean = 'https://djamespoer.com/recruiters/' + page.code;
    const tagged =
      clean + '?utm_source=recruiter&utm_medium=email&utm_campaign=agency&utm_content=' + page.code;
    if (action === 'preview') {
      console.log(JSON.stringify({ page, approval, clean, tagged }, null, 2));
    } else {
      assert.equal(action, 'stage');
      assert.equal(expected, approval, 'Reviewed hash required');
      assert.equal(page.revision, (records[previous]?.revision ?? 0) + 1);
      records[previous < 0 ? records.length : previous] = { ...page, approval };
      check();
      writeFileSync(registry, JSON.stringify(records, null, 2) + '\n');
    }
  }
}
