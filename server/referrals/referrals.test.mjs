// SCRUM-417: /api/referrals against the real migrations on node:sqlite (a D1 stand-in), with a
// fake clock, a captured notifier and an in-memory bucket. Covers sign-in, field limits,
// plain text, rate limits, publishing on send with no sign-in, the recipient email and owner-only revoking.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir, readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';

await mkdir('tmp/unit', { recursive: true });
for (const [entry, out] of [
  ['server/referrals/referrals.ts', 'referrals.mjs'],
  ['server/auth/auth.ts', 'auth-for-referrals.mjs'],
  ['server/homepage/application-homepage.ts', 'application-homepage-for-referrals.mjs'],
  ['src/app/content/application-intro.ts', 'application-intro-for-referrals.mjs'],
]) {
  await build({ entryPoints: [entry], outfile: 'tmp/unit/' + out, bundle: true, format: 'esm', platform: 'node', logLevel: 'error' });
}
const { handleReferrals, BURST } = await import('../../tmp/unit/referrals.mjs');
const { applicationHomepageResponse, applicationKeyResponse, referralCardResponse } = await import('../../tmp/unit/application-homepage-for-referrals.mjs');
const { sha256 } = await import('../../tmp/unit/auth-for-referrals.mjs');
const { parseApplicationHomepage, introParagraphs } = await import('../../tmp/unit/application-intro-for-referrals.mjs');
const schema = (
  await Promise.all(
    ['0001_accounts', '0002_comments', '0003_polls', '0004_referrals', '0005_referral_recipients', '0006_open_referrals'].map(name =>
      readFile(`server/auth/migrations/${name}.sql`, 'utf8'),
    ),
  )
).join('\n');
const networkSchema = await readFile('server/auth/migrations/0007_mynetwork.sql', 'utf8') +
  '\n' + await readFile('server/auth/migrations/0008_campaign_history.sql', 'utf8');

const origin = 'https://djamespoer.com';
const T0 = Date.UTC(2026, 11, 23, 18);
const MINUTE = 60_000;
const note = 'James led accessibility remediation on our insurance platform; he would be a strong fit here.';

function setup() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;' + schema + '\n' + networkSchema);
  const statement = (sql, values = []) => ({
    bind: (...next) => statement(sql, next),
    first: async () => db.prepare(sql).get(...values) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...values) }),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...values).changes) } }),
  });
  const objects = new Map();
  const bucket = {
    put: async (key, value) => void objects.set(key, value),
    delete: async (key) => void objects.delete(key),
  };
  const clock = { now: T0 };
  const sent = [];
  let codes = 0;
  const env = { ACCOUNTS: { prepare: (sql) => statement(sql) }, BREVO_API_KEY: 'test-key', HOMEPAGE_APPLICATIONS: bucket };
  const deps = {
    now: () => clock.now,
    notify: async (_env, message) => void sent.push(message),
    randomHex: () => (++codes).toString(16).padStart(16, '0'),
  };
  let n = 0;
  async function user(name, role = 'member') {
    const id = `user-${++n}`;
    const token = `token-${n}`;
    db.prepare('INSERT INTO users (id, email, display_name, role, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(id, `${id}@example.test`, name, role, T0);
    db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at, last_seen_at) VALUES (?, ?, ?, ?, ?)')
      .run(await sha256(token), id, T0, T0 + 30 * 24 * 60 * MINUTE, T0);
    return `__Host-djp_session=${token}`;
  }
  const call = (path, { body, method = 'POST', cookie, headers = {} } = {}) =>
    handleReferrals(
      new Request(origin + path, {
        method,
        headers: {
          'CF-Connecting-IP': '203.0.113.7',
          ...(method === 'POST' ? { Origin: origin, 'Content-Type': 'application/json' } : {}),
          ...(cookie ? { Cookie: cookie } : {}),
          ...headers,
        },
        body: method === 'POST' ? JSON.stringify(body ?? {}) : undefined,
      }),
      env,
      deps,
      () => {},
    );
  const refer = async (cookie, body) => {
    const response = await call('/api/referrals', { cookie, body });
    return { response, json: await response.json() };
  };
  return { clock, sent, objects, user, call, refer, db, deps, env };
}

const valid = {
  referrerName: 'Pat Example',
  referrerEmail: 'Pat@Example.test',
  recipientName: 'Dana Recruiter',
  recipientEmail: 'Dana@Acme.example',
  role: 'Senior Accessibility Engineer',
  company: 'Acme Health',
  note,
  sourceCode: 'c-w8n4',
};

test('anyone can refer without signing in: card published, recipient emailed, owner told', async () => {
  const { refer, sent, objects, db } = setup();
  const { response, json } = await refer(undefined, { ...valid, note: '  <b>' + note + '</b>\n\n ' });
  assert.equal(response.status, 201);
  assert.equal(json.referral.status, 'approved');
  assert.equal(json.referral.emailed, true);
  assert.match(json.referral.code, /^c-[0-9a-f]{16}$/);
  assert.equal(json.referral.note, '<b>' + note + '</b>');

  const code = json.referral.code;
  const page = parseApplicationHomepage(JSON.parse(objects.get(code + '.json')), code);
  assert.ok(page, 'the published record passes the worker parser');
  assert.equal(page.fallback, 'c-w8n4');
  assert.equal(page.intro.subtitle, 'Referred by Pat Example (pat@example.test)');
  assert.deepEqual(introParagraphs(page.intro.children), [
    ['Hi Dana Recruiter,'],
    ['<b>' + note + '</b>'],
    ['For: Senior Accessibility Engineer at Acme Health'],
  ]);

  const [toRecipient, toOwner] = sent;
  assert.equal(toRecipient.to, 'dana@acme.example');
  assert.match(toRecipient.subject, /Pat Example \(pat@example\.test\)/);
  assert.match(toRecipient.text, new RegExp('/' + code));
  assert.equal(toOwner.to, 'djamespoer@djamespoer.com');

  const row = db.prepare('SELECT user_id, ip_hash, emailed_at FROM referrals').get();
  assert.equal(row.user_id, null);
  assert.match(row.ip_hash, /^[0-9a-f]{64}$/, 'the sending connection is on record');
  assert.ok(row.emailed_at);
});

test('a signed-in sender is linked to their account and session', async () => {
  const { user, refer, db } = setup();
  await refer(await user('Pat Example'), valid);
  const row = db.prepare('SELECT user_id, session_hash FROM referrals').get();
  assert.equal(row.user_id, 'user-1');
  assert.match(row.session_hash, /^[0-9a-f]{64}$/);
});

test('each field is held to its limits', async () => {
  const { refer } = setup();
  for (const [field, value] of [
    ['note', 'Hi.'], ['note', 'x'.repeat(501)], ['role', 'x'], ['company', 'x'.repeat(81)],
    ['recipientName', 'x'], ['recipientEmail', 'not-an-email'], ['referrerName', ''], ['referrerEmail', 'nope'],
  ]) {
    const { response, json } = await refer(undefined, { ...valid, [field]: value });
    assert.equal(response.status, 400);
    assert.equal(json.field, field);
  }
});

test('an unpublished source code falls back to the default homepage', async () => {
  const { refer, objects } = setup();
  const { json } = await refer(undefined, { ...valid, sourceCode: 'c-notreal' });
  assert.equal(JSON.parse(objects.get(json.referral.code + '.json')).fallback, null);
});

test('each connection is rate limited; the signed-in owner is not', async () => {
  const { user, refer } = setup();
  for (let i = 0; i < BURST.count; i++) assert.equal((await refer(undefined, valid)).response.status, 201);
  assert.equal((await refer(undefined, valid)).response.status, 429);
  const owner = await user('James', 'owner');
  for (let i = 0; i <= BURST.count; i++) assert.equal((await refer(owner, valid)).response.status, 201);
});

test('only the owner sees sent referrals and can revoke a card', async () => {
  const { user, refer, call, objects } = setup();
  const member = await user('Pat Example');
  const owner = await user('James', 'owner');
  const { json } = await refer(undefined, valid);
  const id = json.referral.id;
  const code = json.referral.code;

  assert.equal((await call(`/api/referrals/${id}/revoke`, { cookie: member })).status, 403);
  assert.equal((await call(`/api/referrals/${id}/approve`, { cookie: owner })).status, 404, 'no approval step');
  assert.equal((await call('/api/referrals/review', { method: 'GET' })).status, 401);
  assert.equal((await call('/api/referrals/review', { method: 'GET', cookie: member })).status, 403);

  const review = await (await call('/api/referrals/review', { method: 'GET', cookie: owner })).json();
  assert.equal(review.referrals[0].referrer, 'Pat Example');
  assert.equal(review.referrals[0].referrerEmail, 'pat@example.test');

  assert.equal((await call(`/api/referrals/${id}/revoke`, { cookie: owner })).status, 200);
  assert.equal(objects.has(code + '.json'), false, 'revoking unpublishes');
  assert.equal((await call(`/api/referrals/${id}/revoke`, { cookie: owner })).status, 404);
});

test('a cross-site post is refused', async () => {
  const { call } = setup();
  const response = await call('/api/referrals', { body: valid, headers: { Origin: 'https://evil.example' } });
  assert.equal(response.status, 403);
});

test('every card is crawlable, and only referral records load by code', async () => {
  const code = 'c-0123456789abcdef';
  const robotsAndLookup = async subtitle => {
    const card = {
      code,
      fallback: 'c-p3h7',
      intro: {
        title: 'D. James Poer',
        subtitle,
        children: ['A note.'],
        actions: [
          { label: 'See the work', href: '/work/djamespoer', icon: 'arrow' },
          { label: 'Email me', href: 'mailto:djamespoer@djamespoer.com', icon: 'mail' },
        ],
      },
    };
    const text = JSON.stringify(card);
    const response = await applicationHomepageResponse(
      new Request(origin + '/' + code, { method: 'HEAD' }),
      code,
      { fetch: async () => new Response(null) },
      { get: async () => ({ size: text.length, text: async () => text }) },
    );
    assert.ok(response, 'the card is served');
    const lookup = await referralCardResponse(
      new Request(origin + '/api/referrals/card/' + code),
      { get: async () => ({ size: text.length, text: async () => text }) },
    );
    const key = await applicationKeyResponse(
      new Request(origin + '/api/applications/key/' + code),
      { get: async () => ({ size: text.length, text: async () => text }) },
    );
    return [response.headers.get('X-Robots-Tag'), lookup.status, key.status];
  };
  assert.deepEqual(await robotsAndLookup('Referred by Pat Example (pat@example.test)'), [null, 200, 404]);
  assert.deepEqual(await robotsAndLookup('Hello, Example Company'), [null, 404, 200], 'employer records are not served by code');
});

const network = '/api/referrals/mynetwork';
test('migration preserves existing guest referrals without attributing them to a contact', () => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;' + schema);
  db.exec(`INSERT INTO referrals (id, code, referrer_name, referrer_email, source_code,
    recipient_name, recipient_email, role, note, status, created_at) VALUES
    ('legacy', 'c-old1', 'Pat', 'pat@example.test', 'c-k7m2', 'Sam', 'sam@example.test',
     'Engineer', 'Existing referral', 'approved', 100)`);
  const original = db.prepare('SELECT * FROM referrals').get();
  db.exec(networkSchema);
  const migrated = db.prepare('SELECT * FROM referrals').get();
  assert.deepEqual({ ...migrated }, { ...original, network_id: null, parent_code: null });
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  db.close();
});

const draft = {
  recipientName: 'Alex',
  recipientEmail: 'alex@example.test',
  campaign: 'Private client introductions',
  subject: 'A personal hello',
  note: 'I can help with the site.\n\nThanks,\nJames',
  version: 'consulting',
  accordion: 'bullets',
  buttons: ['quote', 'services', 'refer'],
};

test('mynetwork is owner only, with same-origin writes and private drafts', async () => {
  const { call, user, objects, sent, refer } = setup();
  const cookie = await user('James', 'owner');
  const member = await user('Member');
  for (const method of ['GET', 'POST']) {
    assert.equal((await call(network, { method, body: draft })).status, 401);
    assert.equal((await call(network, { method, cookie: member, body: draft })).status, 403);
  }
  assert.equal((await call(network, { cookie, headers: { Origin: 'https://example.test' }, body: draft })).status, 403);
  for (const bad of [{ buttons: ['https://example.test'] }, { version: 'PLAT-01' }, { subject: 'Hi\nBcc: x' },
    { accordion: 'unknown' }, { recipientName: 'a'.repeat(81) }, { id: 'bad-id' }]) {
    assert.equal((await call(network, { cookie, body: { ...draft, ...bad } })).status, 400);
  }
  const { item } = await (await call(network, {
    cookie, body: { ...draft, status: 'sent', code: 'c-abcd', note: '' },
  })).json();
  assert.equal(item.status, 'draft');
  assert.match(item.code, /^c-[a-f0-9]{16}$/);
  assert.equal((await call(network + '/' + item.id + '/publish', { cookie })).status, 400);
  const changed = await (await call(network, { cookie, body: { ...draft, id: item.id } })).json();
  assert.equal(changed.item.code, item.code);
  assert.equal((await call(network + '/' + item.id + '/send', { cookie })).status, 409);
  const list = await call(network, { method: 'GET', cookie });
  assert.match(list.headers.get('Cache-Control'), /no-store/);
  assert.deepEqual((await list.json()).items, [changed.item]);
  const other = await user('Other owner', 'owner');
  assert.deepEqual((await (await call(network, { method: 'GET', cookie: other })).json()).items, []);
  assert.equal((await call(network + '/' + item.id + '/publish', { cookie: other })).status, 404);
  assert.equal((await call(network, { cookie: other, body: { ...draft, id: item.id } })).status, 409);
  const guestReview = await call('/api/referrals/review', { method: 'GET', cookie });
  assert.deepEqual((await guestReview.json()).referrals, []);
  assert.equal(objects.size, 0);
  assert.equal(sent.length, 0);

  const guest = await refer(undefined, { ...valid, referrerEmail: 'djamespoer@djamespoer.com' });
  assert.match(JSON.parse(objects.get(guest.json.referral.code + '.json')).intro.subtitle, /^Referred by /);
});

test('consulting card is link-only until one explicit send and revocable after sending', async () => {
  const { call, user, sent, objects, db, refer } = setup();
  const cookie = await user('James', 'owner');
  const { item } = await (await call(network, { cookie, body: draft })).json();
  const act = action => call(network + '/' + item.id + '/' + action, { cookie });
  const response = await act('publish');
  assert.equal(response.status, 200);
  const published = (await response.json()).item;
  assert.equal(published.category, 'mynetwork');
  assert.equal(published.objective, 'consulting');
  assert.equal(published.status, 'published');
  assert.match(published.attributionKey, /^[a-f0-9]{24}$/);
  assert.equal((await act('publish')).status, 409);
  assert.equal((await call(network, { cookie, body: { ...draft, id: item.id } })).status, 409);
  assert.equal(sent.length, 0);
  const payload = objects.get(item.code + '.json');
  const card = parseApplicationHomepage(JSON.parse(payload), item.code);
  assert.equal(card.mynetwork, true);
  assert.equal(card.fallback, null);
  assert.doesNotMatch(card.intro.subtitle, /Referred by/);
  assert.match(payload, /Hi Alex,/);
  for (const value of [draft.recipientEmail, draft.subject, draft.campaign, item.id]) {
    assert.equal(payload.includes(value), false);
  }
  assert.ok(card.fit.strengths.length);
  assert.ok(card.intro.actions.some(a => a.href.startsWith('/consulting')));
  const stored = { get: async () => ({ size: payload.length, text: async () => payload }) };
  const head = await applicationHomepageResponse(new Request(origin + '/' + item.code, { method: 'HEAD' }),
    item.code, { fetch: async () => new Response(null) }, stored);
  assert.equal(head.headers.get('X-Robots-Tag'), 'noindex, nofollow');
  assert.equal((await referralCardResponse(new Request(origin + '/api/referrals/card/' + item.code), stored)).status, 404);

  const attempts = await Promise.all([act('send'), act('send')]);
  assert.deepEqual(attempts.map(a => a.status).sort(), [200, 409]);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, draft.recipientEmail);
  assert.equal(sent[0].text, 'Hi Alex,\n\n' + draft.note + '\n\nView my card: ' + origin + '/' + item.code);
  assert.equal(sent[0].subject, draft.subject);
  assert.equal((await act('send')).status, 409);

  const child = await refer(undefined, { ...valid, sourceCode: item.code });
  const grandchild = await refer(undefined, { ...valid, sourceCode: child.json.referral.code });
  const row = db.prepare('SELECT network_id, parent_code FROM referrals WHERE code = ?').get(grandchild.json.referral.code);
  assert.equal(row.network_id, item.id);
  assert.equal(row.parent_code, child.json.referral.code);
  assert.equal(objects.get(child.json.referral.code + '.json').includes(draft.recipientName), false);
  const tracked = (await (await call(network, { method: 'GET', cookie })).json()).items[0];
  assert.equal(tracked.referrals, 2);
  const record = body => call(network + '/' + item.id + '/outcome', {cookie,body});
  assert.equal((await record({outcome:'invented'})).status,400);
  assert.equal((await record({outcome:'Reply',revision:0})).status,409);
  const result = await (await record({outcome:'Reply',revision:tracked.updatedAt})).json();
  assert.equal(result.item.outcome,'Reply');
  assert.equal(result.item.referrals,2);
  assert.equal(result.item.status,'sent');
  assert.equal(tracked.status, 'sent');
  assert.ok(tracked.emailedAt);
  assert.equal((await act('revoke')).status, 200);
  assert.equal(objects.has(item.code + '.json'), false);
  assert.equal((await act('send')).status, 409);
});

test('all seven résumé variants preserve the chosen action and accordion without requiring email', async () => {
  const { call, user, objects, sent } = setup();
  const cookie = await user('James', 'owner');
  const { versions } = JSON.parse(await readFile('content/resume/versions.json', 'utf8'));
  assert.equal(versions.length, 7);
  for (const [index, { assetId: version, href }] of versions.entries()) {
    const accordion = index % 2 ? 'bullets' : 'tmj';
    const body = { ...draft, recipientEmail: '', version, accordion, buttons: ['resume', 'work'] };
    const { item } = await (await call(network, { cookie, body })).json();
    const path = network + '/' + item.id;
    assert.equal((await call(path + '/publish', { cookie })).status, 200, version);
    const card = JSON.parse(objects.get(item.code + '.json'));
    assert.equal(card.allowReferral, false);
    assert.equal(!!card.fit, accordion === 'bullets');
    assert.ok(card.intro.actions.some(a => a.icon === 'file' && a.href === href));
    assert.equal((await call(path + '/send', { cookie })).status, 400);
  }
  assert.equal(objects.size, 7);
  assert.equal(sent.length, 0);
});

test('failed publishing is recoverable and uncertain delivery is never retried', async () => {
  const { call, user, deps, env } = setup();
  const cookie = await user('James', 'owner');
  const { item } = await (await call(network, { cookie, body: draft })).json();
  const act = action => call(network + '/' + item.id + '/' + action, { cookie });
  const put = env.HOMEPAGE_APPLICATIONS.put;
  env.HOMEPAGE_APPLICATIONS.put = async () => { throw new Error('offline'); };
  assert.equal((await act('publish')).status, 503);
  env.HOMEPAGE_APPLICATIONS.put = put;
  assert.equal((await act('publish')).status, 200);
  deps.notify = async () => { throw new Error('timeout'); };
  const response = await act('send');
  assert.equal(response.status, 502);
  const { item: failed } = await response.json();
  assert.equal(failed.status, 'failed');
  assert.equal(failed.emailedAt, null);
  assert.equal((await act('send')).status, 409);
  const remove = env.HOMEPAGE_APPLICATIONS.delete;
  env.HOMEPAGE_APPLICATIONS.delete = async () => { throw new Error('offline'); };
  assert.equal((await act('revoke')).status, 503);
  const list = await (await call(network, { method: 'GET', cookie })).json();
  assert.equal(list.items[0].status, 'revoking');
  assert.equal((await act('send')).status, 409);
  env.HOMEPAGE_APPLICATIONS.delete = remove;
  assert.equal((await act('revoke')).status, 200);
});

test('outcomes cannot interrupt publishing, sending or revoking, even at the current revision', async () => {
  const { call, user, deps, env, objects } = setup();
  const cookie = await user('James', 'owner');
  const { item } = await (await call(network, { cookie, body: draft })).json();
  const act = (action, body = {}) => call(network + '/' + item.id + '/' + action, { cookie, body });
  const read = async () => (await (await call(network, { method: 'GET', cookie })).json()).items[0];
  const checks = [];
  for (const [target, method] of [
    [env.HOMEPAGE_APPLICATIONS, 'put'], [deps, 'notify'], [env.HOMEPAGE_APPLICATIONS, 'delete'],
  ]) {
    const original = target[method];
    target[method] = async (...args) => {
      const row = await read();
      const result = await act('outcome', { outcome: 'Reply', revision: row.updatedAt });
      checks.push([row.status, result.status]);
      return original.apply(target, args);
    };
  }
  for (const action of ['publish', 'send', 'revoke']) {
    assert.equal((await act(action)).status, 200, action);
    if (action === 'send') assert.equal((await act('send')).status, 409);
  }
  assert.deepEqual(checks, [['publishing', 409], ['sending', 409], ['revoking', 409]]);
  assert.equal((await read()).status, 'revoked');
  assert.equal((await read()).outcome, 'Unrecorded');
  assert.equal(objects.size, 0);
});

test('LinkedIn article → Refer James → job branches with a private owner-only history', async () => {
  const { db, user, call, env, refer, objects } = setup();
  const { articleCode, campaignCode, campaignDestination, articleIds, shareChannels } =
    await import('../../src/app/content/campaign-path.ts');
  for (const slug of Object.keys(articleIds)) for (const key of Object.keys(shareChannels)) {
    assert.ok(db.prepare('SELECT code FROM campaign_history WHERE code=?').get(articleCode(slug,key)));
  }
  const source = articleCode('flex', '7k');
  const landing = new URL(origin + '/blognostisphere/flex?campaign=' + source);
  const home = campaignDestination(landing, new URL('/', origin));
  assert.equal(campaignCode(home), source);
  const { json } = await refer(undefined, { ...valid, sourceCode: campaignCode(home) });
  const referral = json.referral.code;
  assert.ok(!JSON.stringify(json).includes(source));
  assert.ok(!objects.get(referral+'.json').includes(source));
  const cookie = await user('James','owner');
  const job = 'c-abc123ef45678901';
  const history = '/api/referrals/history/';
  const read = code => call(history + code, {method:'GET',cookie});
  const link = parentCode => call(history + job, {cookie,body:{parentCode}});
  assert.equal((await call(history+referral,{method:'GET'})).status,401);
  assert.equal((await link(referral)).status,404);
  env.HOMEPAGE_APPLICATIONS.head = async key => key === job+'.json' ? {customMetadata:{owner:'private'}} : null;
  assert.equal((await link(referral)).status,200);
  assert.equal((await link(referral)).status,200);
  assert.equal((await link(source)).status,409);
  assert.equal((await link(job)).status,400);
  const path = (await (await read(job)).json()).path;
  assert.deepEqual(path.map(r=>r.code),[source,referral,job]);
  assert.deepEqual(path.map(r=>r.label),['LinkedIn · flex','Refer James','Job']);
  const sibling = (await refer(undefined,{...valid,sourceCode:referral})).json.referral.code;
  assert.deepEqual((await (await read(sibling)).json()).path.map(r=>r.code),[source,referral,sibling]);
  const contact = await (await call(network,{cookie,body:{...draft,parentCode:job}})).json();
  assert.deepEqual((await (await read(contact.item.code)).json()).path.map(r=>r.code),[source,referral,job,contact.item.code]);
  assert.throws(()=>db.prepare('UPDATE campaign_history SET parent_code=? WHERE code=?').run(job,source));
  assert.throws(()=>db.exec("INSERT INTO campaign_history(code,parent_code,kind,label) VALUES('c-bad1','c-missing','job','Job')"));
  const add = db.prepare("INSERT INTO campaign_history(code,parent_code,kind,label) VALUES(?,?,'job','Job')");
  let parent = job;
  for (let i=0;i<1200;i++) {
    const code = 'c-test'+i;
    add.run(code,parent);
    parent = code;
  }
  assert.equal((await (await read(parent)).json()).path.length,1203);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
});

test('legacy links in pasted fields cannot be published or emailed', async () => {
  const { user, call, sent, objects, refer } = setup();
  const cookie = await user('James','owner');
  const note = 'See https://djamespoer.com/?utm_source=old';
  assert.equal((await refer(undefined,{...valid,note})).response.status,400);
  const saved = await (await call(network,{cookie,body:{...draft,note}})).json();
  assert.equal((await call(network+'/'+saved.item.id+'/publish',{cookie})).status,400);
  assert.equal(sent.length,0);
  assert.equal(objects.size,0);
});

for (const delivery of ['text', 'copy']) {
  test(delivery + ' publishes a card without saving or emailing a recipient address', async () => {
    const { refer, sent, objects, db } = setup();
    const { response, json } = await refer(undefined, { ...valid, delivery });
    assert.equal(response.status, 201);
    assert.equal(json.referral.emailed, false);
    assert.equal(json.referral.recipientEmail, null);
    assert.equal(db.prepare('SELECT recipient_email FROM referrals').get().recipient_email, null);
    assert.ok(objects.has(json.referral.code + '.json'));
    assert.deepEqual(sent.map(message => message.to), ['djamespoer@djamespoer.com']);
    assert.doesNotMatch(sent[0].text, /Dana@Acme/i);
  });
}

test('unknown delivery and missing email for email delivery fail before publication', async () => {
  const { refer, sent, objects } = setup();
  for (const delivery of ['unknown', 'email', undefined]) {
    const { response } = await refer(undefined, { ...valid, delivery, recipientEmail: '' });
    assert.equal(response.status, 400);
  }
  assert.equal(objects.size, 0);
  assert.equal(sent.length, 0);
});
