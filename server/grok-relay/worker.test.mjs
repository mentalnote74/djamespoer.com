import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import relay, { shouldWakeGrok } from './worker.ts';

const secret = 'test-signing-secret';
const env = { SLACK_SIGNING_SECRET: secret, GROK_WEBHOOK_URL: 'https://grok.test/hook', GROK_WEBHOOK_KEY: 'test-key' };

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

test('wakes only on handoff lines addressed to Grok', () => {
  assert.equal(shouldWakeGrok({ type: 'message', text: 'S1|DJPC|384|BD.cl>TL.gk|HO|c12753' }), true);
  assert.equal(shouldWakeGrok({ type: 'message', text: 'S1|DJPC|384|BD.cl>UX.gk|HO|c12753' }), true);
  assert.equal(shouldWakeGrok({ type: 'message', text: 'S1|DJPC|384|TL.gk>QA.dt|HO|c12760' }), false);
  assert.equal(shouldWakeGrok({ type: 'message', text: 'lunch?' }), false);
  assert.equal(shouldWakeGrok({ type: 'message', subtype: 'message_changed', text: 'S1|DJPC|384|BD.cl>TL.gk|HO|c1' }), false);
});
