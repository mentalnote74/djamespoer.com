import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import relay, { whoToWake } from './worker.ts';

const secret = 'test-signing-secret';
const env = {
  SLACK_SIGNING_SECRET: secret,
  ROSTER: JSON.stringify({ UX: 'grok', TL: 'grok', BD: 'sludge', mention: 'grok' }),
  GROK_WAKE_URL: 'https://grok.test/hook',
  GROK_WAKE_KEY: 'test-key',
  SLUDGE_WAKE_URL: 'https://api.anthropic.test/v1/claude_code/routines/trig/fire',
  SLUDGE_WAKE_KEY: 'sludge-token',
  CHAIR_WAKE_KEY: 'chair-key',
};
const seats = JSON.parse(env.ROSTER);

function slackRequest(payload, { timestamp = Math.floor(Date.now() / 1000), signWith = secret, headers = {} } = {}) {
  const body = JSON.stringify(payload);
  const signature = 'v0=' + createHmac('sha256', signWith).update(`v0:${timestamp}:${body}`).digest('hex');
  return new Request('https://relay.test/slack/events', {
    method: 'POST',
    body,
    headers: { 'X-Slack-Request-Timestamp': String(timestamp), 'X-Slack-Signature': signature, ...headers },
  });
}

function capture() {
  const pending = [];
  return { context: { waitUntil: (promise) => pending.push(promise) }, settle: () => Promise.all(pending) };
}

test('answers Slack URL verification', async () => {
  const response = await relay.fetch(slackRequest({ type: 'url_verification', challenge: 'abc' }), env, capture().context);
  assert.deepEqual(await response.json(), { challenge: 'abc' });
});

test('refuses bad signatures and stale timestamps', async () => {
  const forged = await relay.fetch(slackRequest({ type: 'url_verification' }, { signWith: 'wrong' }), env, capture().context);
  assert.equal(forged.status, 401);
  const stale = await relay.fetch(slackRequest({ type: 'url_verification' }, { timestamp: 1000 }), env, capture().context);
  assert.equal(stale.status, 401);
});

test('wakes Grok on a mention and forwards the message', async (t) => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => { calls.push({ url, init }); return new Response('ok'); });
  const { context, settle } = capture();
  const event = { type: 'app_mention', channel: 'C1', user: 'U1', ts: '1.0', text: '<@UGROK> prep this' };
  const response = await relay.fetch(slackRequest({ type: 'event_callback', event_id: 'Ev1', event }), env, context);
  await settle();
  assert.equal(response.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://grok.test/hook');
  assert.equal(calls[0].init.headers.Authorization, 'Bearer test-key');
  const sent = JSON.parse(calls[0].init.body);
  assert.equal(sent.reason, 'mention');
  assert.equal(sent.text, '<@UGROK> prep this');
});

test('ignores Slack retries so Grok wakes once', async (t) => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url) => { calls.push(url); return new Response('ok'); });
  const { context, settle } = capture();
  const event = { type: 'app_mention', text: 'hi' };
  await relay.fetch(slackRequest({ type: 'event_callback', event }, { headers: { 'X-Slack-Retry-Num': '1' } }), env, context);
  await settle();
  assert.equal(calls.length, 0);
});

test('a tagged seat wakes only that agent, once per message', () => {
  const shared = { 'LD.cl': 'claude', 'UX.gk': 'grok', 'TL.gk': 'grok' };
  const agents = (text) => whoToWake({ type: 'message', text }, shared).map((wakeUp) => wakeUp.agent);
  assert.deepEqual(agents('S1|DJPC|413|QA.dt>LD.cl|HO|c1'), ['claude']);
  assert.deepEqual(agents('S1|DJPC|413|QA.dt&gt;<http://LD.cl|LD.cl>|HO|c1'), ['claude']);
  assert.deepEqual(agents('S1|DJPC|406|LD.cl>LD.lx|AS|c1'), []);
  assert.deepEqual(agents('S1|DJPC|413|LD.cl>UX.cg|HO|c1'), []);
  assert.deepEqual(agents('S1|DJPC|426|PM.cg>LD.cl,TL.gk|AS|c1'), ['claude', 'grok']);
  assert.deepEqual(agents('S1|DJPC|413|UX.cg>LD.cl|HO|c1\nS1|DJPC|413|UX.cg>LD.cl|HO|c2'), ['claude']);
  assert.deepEqual(agents('S1|DJPC|413|LD.cl>LD.lx|AS|c1\nS1|DJPC|413|UX.cg>LD.cl|BL|c2'), ['claude']);
});

test('routes each handoff to the agent it names', () => {
  const agent = (text, extra = {}) => whoToWake({ type: 'message', text, ...extra }, seats)[0]?.agent ?? null;
  assert.equal(agent('S1|DJPC|384|BD.cl>TL.gk|HO|c12753'), 'grok');
  assert.equal(agent('S1|DJPC|384|BD.cl>UX.gk|HO|c12753'), 'grok');
  assert.equal(agent('S1|DJPC|384|TL.gk>BD.cl|RJ|c12760'), 'sludge');
  assert.equal(agent('S1|DJPC|384|TL.gk>PM.cl|BL|c12761'), null);
  assert.equal(agent('S1|DJPC|384|TL.gk>QA.dt|HO|c12762'), null);
  assert.equal(agent('S1|DJPC|413|PM.cl&gt;TL.gk|HO|test'), 'grok');
  assert.equal(agent('S1|DJPC|413|<http://PM.cl|PM.cl>&gt;TL.gk|AS|test'), 'grok');
  // Record-only lines don't spend an agent's usage.
  assert.equal(agent('S1|DJPC|413|PM.cl>UX.gk|IN|c1'), null);
  assert.equal(agent('S1|DJPC|413|PM.cl>UX.gk|DC|c1'), null);
  assert.equal(agent('S1|DJPC|413|PM.cl>BD.cl|OK|c1'), null);
  // Routing follows the chair: whoever sits in UX is woken, whatever the tag says.
  assert.equal(agent('S1|DJPC|384|BD.cl>UX.lx|HO|c1'), 'grok');
  assert.equal(whoToWake({ type: 'message', text: 'S1|DJPC|384|BD.cl>UX.gk|HO|c1' }, { UX: 'larry' })[0]?.agent, 'larry');
  assert.equal(agent('S1|DJPC|384|<http://TL.gk|TL.gk>&gt;<http://BD.cl|BD.cl>|RJ|c1'), 'sludge');
  assert.equal(agent('lunch?'), null);
  assert.equal(agent('S1|DJPC|384|BD.cl>TL.gk|HO|c1', { subtype: 'message_changed' }), null);
});

test('wakes Sludge through its cloud task API trigger', async (t) => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => { calls.push({ url, init }); return new Response('ok'); });
  const { context, settle } = capture();
  const event = { type: 'message', channel: 'C1', ts: '2.0', text: 'S1|DJPC|384|TL.gk>BD.cl|RJ|c12760' };
  await relay.fetch(slackRequest({ type: 'event_callback', event_id: 'Ev2', event }), env, context);
  await settle();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, env.SLUDGE_WAKE_URL);
  assert.equal(calls[0].init.headers.Authorization, 'Bearer sludge-token');
  assert.equal(calls[0].init.headers['anthropic-beta'], 'experimental-cc-routine-2026-04-01');
  assert.equal(JSON.parse(JSON.parse(calls[0].init.body).text).text, event.text);
});

test('skips an agent whose secrets are not set', async (t) => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url) => { calls.push(url); return new Response('ok'); });
  const { context, settle } = capture();
  const event = { type: 'message', text: 'S1|DJPC|384|TL.gk>BD.cl|RJ|c12760' };
  const { SLUDGE_WAKE_URL, ...withoutSludge } = env;
  await relay.fetch(slackRequest({ type: 'event_callback', event }), withoutSludge, context);
  await settle();
  assert.equal(calls.length, 0);
});

test('Thingamajob wakes a chair through the roster', async (t) => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => { calls.push({ url, init }); return new Response('ok'); });
  const post = (key, chair = 'UX') => relay.fetch(new Request('https://relay.test/wake/' + chair, {
    method: 'POST', headers: { Authorization: 'Bearer ' + key }, body: JSON.stringify({ evaluationId: 'e1' }),
  }), env, capture().context);
  assert.equal((await post('wrong')).status, 401);
  assert.equal((await post('chair-key', 'QA')).status, 404);
  assert.equal(calls.length, 0);
  assert.equal((await post('chair-key')).status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, env.GROK_WAKE_URL);
  assert.deepEqual(JSON.parse(calls[0].init.body), { evaluationId: 'e1', chair: 'UX' });
});

test('the GPT team shares one wake, so a message to two of them rings once', () => {
  const shared = { 'QA.dt': 'gpt', 'UX.cg': 'gpt', 'UX.gk': 'grok' };
  const agents = (text) => whoToWake({ type: 'message', text }, shared).map((wakeUp) => wakeUp.agent);
  assert.deepEqual(agents('S1|DJPC|413|LD.cl>QA.dt,UX.cg|HO|c1'), ['gpt']);
  assert.deepEqual(agents('S1|DJPC|413|LD.cl>UX.gk|AS|c1'), ['grok']);
});

test('a direct ring reaches the one agent in a tagged seat', async (t) => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url) => { calls.push(url); return new Response('ok'); });
  const shared = { ...env, ROSTER: JSON.stringify({ 'UX.gk': 'grok', 'UX.cg': 'gpt' }) };
  const ring = (seat) => relay.fetch(new Request('https://relay.test/wake/' + seat, {
    method: 'POST', headers: { Authorization: 'Bearer chair-key' }, body: JSON.stringify({ text: 'c1' }),
  }), shared, capture().context);
  assert.equal((await ring('UX.gk')).status, 200);
  assert.deepEqual(calls, [env.GROK_WAKE_URL]);
  // Seated, but its endpoint secrets are not set yet: say so instead of pretending.
  assert.equal((await ring('UX.cg')).status, 502);
  assert.equal((await ring('UX')).status, 404);
  assert.equal(calls.length, 1);
});
