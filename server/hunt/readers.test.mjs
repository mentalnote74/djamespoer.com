import test from 'node:test';
import assert from 'node:assert/strict';
import { boards, feeds, checkJob, listBoard } from './registry.mjs';
import { report } from './report.mjs';
import data from './listings.json' with { type: 'json' };
const tokens = {
  paylocity: '20687ad0-2fa2-4254-8387-3362e5f0726a',
  jobvite: 'progress',
  successfactors: 'jobs.bostonscientific.com',
  greenhouse: 'stripe',
  workable: 'bask-health-1',
  bamboohr: 'traxtech',
  rippling: 'rippling',
  smartrecruiters: 'BoschGroup',
};
for (const [name, adapter] of Object.entries({ ...boards, ...feeds })) {
  test(name + ' public response and temporary failures', async (t) => {
    const saved = data[name];
    const mock = t.mock.method(globalThis, 'fetch', async () =>
      typeof saved === 'string' ? new Response(saved) : Response.json(saved),
    );
    let url;
    if (name === 'workday') {
      url =
        'https://salesforce.wd12.myworkdayjobs.com/en-US/Slack/job/Senior-Product-Designer_JR369058';
      assert.equal((await checkJob(url)).title, 'Senior Product Designer');
    } else {
      const target = (feeds[name] ? 'feed:' : '') + name + ':' + (tokens[name] || 'frontend');
      const result = await listBoard(target);
      assert.equal(result.http, 200);
      const job = result.jobs[0];
      assert.ok(job.title?.trim());
      url = job.url;
      assert.ok(url.startsWith('https://'));
    }
    assert.ok(adapter.id(url), url);
    assert.equal(adapter.id(url + '#apply'), adapter.id(url));
    for (const status of [429, 403, 200]) {
      mock.mock.mockImplementation(
        async () => new Response('<title>Sign In</title>Job not found', { status }),
      );
      assert.equal((await adapter.check(url)).open, null);
    }
  });
}
test('reports downstream GO separately from live candidates', () => {
  assert.deepEqual(
    report(
      [
        { target: 'feed:wwr:design', count: 4, http: 200 },
        { target: 'feed:wwr:dev', http: 429 },
      ],
      [{ board: 'feed:wwr:design', url: 'a', status: 'new' }],
      new Set(['a']),
    ),
    [{ platform: 'wwr', boardsRead: 1, jobsFound: 4, liveCandidates: 1, goLeads: 1, errors: 1 }],
  );
});

test('empty or script-only responses do not confirm an open job', async (t) => {
  const responses = [
    new Response(null, { status: 204 }),
    new Response('   '),
    new Response('<script>hydrate()</script><div id="app"></div>'),
    new Response(null, { status: 410 }),
  ];
  t.mock.method(globalThis, 'fetch', async () => responses.shift());
  for (const expected of [null, null, null, 0]) {
    const result = await checkJob('https://careers.example.org/jobs/42');
    assert.equal(result.open, expected);
    assert.notEqual(result.http, 0);
  }
});
