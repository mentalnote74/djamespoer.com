import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { visits } from './application-visits.mjs';
import { applicationKey } from '../../server/homepage/application-key.ts';
import { mkdirSync, writeFileSync } from 'node:fs';

test('group engagement by verified card and visit, and never guess between duplicate rows', async () => {
  const code = 'c-1234567890abcdef';
  const key = await applicationKey(code);
  const archive = [[12, 'Example', 'Designer', 'req1', '', '', '', 'https://djamespoer.com/' + code]];
  const row = (visit, minute, event, seconds) => ({
    dimensionValues: [minute, 'https://djamespoer.com/?app_ref=' + key + '&app_visit=' + visit.repeat(24), event].map(value => ({ value })),
    metricValues: [{ value: '1' }, { value: String(seconds) }],
  });
  const report = { rows: [row('a', '202612301003', 'fit_open', 9), row('a', '202612301002', 'page_view', 2), row('b', '202612301005', 'page_view', 0)] };
  const result = await visits(archive, report);
  assert.equal(result.length, 2);
  assert.equal(result[0].application.history, 12);
  assert.equal(result[0].activeSeconds, 11);
  assert.equal(result[0].events[0].event, 'page_view');
  const duplicate = [...archive[0]];
  duplicate[0] = '';
  assert.equal((await visits([duplicate, ...archive], report))[0].application.history, 12);
  duplicate[3] = 'another-requisition';
  assert.equal((await visits([...archive, duplicate], report))[0].application, null);
  mkdirSync('tmp/unit', { recursive: true });
  writeFileSync('tmp/unit/archive.json', JSON.stringify(archive));
  writeFileSync('tmp/unit/receipt.json', JSON.stringify({ results: { applicationVisits: report } }));
  const output = execFileSync(process.execPath, [
    'scripts/analytics/application-visits.mjs', 'tmp/unit/archive.json', 'tmp/unit/receipt.json',
  ], { encoding: 'utf8' });
  assert.deepEqual(JSON.parse(output), result);
  await assert.rejects(visits(archive, { ...report, rowCount: 5 }));
});
const run = (...args) =>
  JSON.parse(
    execFileSync(process.execPath, ['scripts/analytics/report.mjs', ...args], {
      encoding: 'utf8',
      env: { ...process.env, GOOGLE_ANALYTICS_ACCESS_TOKEN: '' },
    }),
  );
test('future/default reports include Florida and all public traffic', () => {
  const report = run('2026-11-05', '2026-11-06');
  assert.equal(report.historicalFloridaExcluded, false);
  assert.equal(report.requests.arrival.dimensionFilter, undefined);
  assert.equal(
    report.requests.arrival.dimensions.some((d) => d.name === 'landingPage'),
    true,
  );
});
test('historical filter requires an explicit cutoff and cannot silently exclude later Florida visitors', () => {
  const report = run(
    '2026-10-08',
    '2026-11-04',
    '--historical-exclude-florida',
    '--historical-through=2026-11-04',
  );
  assert.equal(
    report.requests.arrival.dimensionFilter.notExpression.filter.stringFilter.value,
    'Florida',
  );
  for (const flags of [
    ['--historical-exclude-florida'],
    ['--historical-exclude-florida', '--historical-through=2026-11-03'],
  ]) {
    const result = spawnSync(
      process.execPath,
      ['scripts/analytics/report.mjs', '2026-10-08', '2026-11-04', ...flags],
      { encoding: 'utf8', env: { ...process.env, GOOGLE_ANALYTICS_ACCESS_TOKEN: '' } },
    );
    assert.notEqual(result.status, 0);
  }
});
