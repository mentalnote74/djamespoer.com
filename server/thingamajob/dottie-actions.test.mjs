import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { makeActions, tools } from './dottie-actions.mjs';

const evaluationId = '8f390d5c-b422-4c23-b737-aeae6579f97a';
const feedbackId = 'ad011758-c896-4a5a-894b-25938bbb7540';
const credentials = { accessId: 'mock-id', accessSecret: 'mock-access', resumeToken: 'mock-worker' };
const fixture = await PDFDocument.create();
fixture.addPage().drawText('Fictional Thingamajob TEST fixture');
const pdf = Buffer.from(await fixture.save());
const testUrl = 'https://api-test.djamespoer.com/api/thingamajob/test/v1/resumes';
const authorized = { verified: true };

function setup(t, response) {
  const transport = t.mock.fn(response);
  const loadSecrets = t.mock.fn(async () => credentials);
  const call = makeActions({ authorize: (ctx) => ctx?.verified === true, loadSecrets, transport });
  return { call, loadSecrets, transport };
}

test('auth smoke echoes a challenge without accessing secrets, upstream or models', async (t) => {
  const { call, transport, loadSecrets } = setup(t);
  for (const name of tools) await assert.rejects(call(name, {}, null), /Forbidden/);
  assert.deepEqual(await call(tools[0], { nonce: evaluationId }, authorized), {
    status: 'ok', service: 'thingamajob-test', nonce: evaluationId,
  });
  assert.equal(transport.mock.callCount(), 0);
  assert.equal(loadSecrets.mock.callCount(), 0);
});

test('only fixed actions reach TEST; generation and GET replay return the same PDF', async (t) => {
  const { call, transport } = setup(t, () => new Response(pdf, {
    headers: { 'Content-Type': 'application/pdf', 'X-Thingamajob-Resume-Id': evaluationId },
  }));
  await assert.rejects(call(tools[1], { evaluationId, posting: 'Fictional', url: 'https://example.test' }, authorized), /Unknown/);
  await assert.rejects(call(tools[2], { evaluationId: '../private' }, authorized), /UUID/);
  const first = await call(tools[1], { evaluationId, posting: 'Fictional posting' }, authorized);
  const next = await call(tools[2], { evaluationId }, authorized);
  assert.deepEqual(first.bytes, pdf);
  assert.deepEqual(next.bytes, first.bytes);
  const artifactDir = await mkdtemp(join(tmpdir(), 'dottie-pdf-fixture-'));
  t.after(() => rm(artifactDir, { recursive: true, force: true }));
  const artifact = join(artifactDir, evaluationId + '.pdf');
  await writeFile(artifact, next.bytes, { flag: 'wx' });
  const offlineBytes = await readFile(artifact);
  assert.equal((await PDFDocument.load(offlineBytes)).getPageCount(), 1);
  const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
  assert.equal(hash(offlineBytes), hash(first.bytes));
  const [[url, post], [getUrl, get]] = transport.mock.calls.map(({ arguments: args }) => args);
  assert.equal(url, testUrl);
  assert.equal(getUrl, testUrl + '/' + evaluationId);
  assert.equal(post.redirect, 'manual');
  assert.equal(get.redirect, 'manual');
  assert.equal(post.headers.get('CF-Access-Client-Id'), credentials.accessId);
  assert.equal(post.headers.get('CF-Access-Client-Secret'), credentials.accessSecret);
  assert.equal(post.headers.get('Authorization'), 'Bearer ' + credentials.resumeToken);
  assert.equal(post.headers.get('Idempotency-Key'), evaluationId);
  assert.deepEqual(JSON.parse(post.body), { method: 'text', text: 'Fictional posting' });
});

test('feedback retries reuse their ID and upstream body stays private', async (t) => {
  let count = 0;
  const { call, transport } = setup(t, () => new Response('private upstream text', { status: count++ ? 200 : 201 }));
  const input = { evaluationId, feedbackId, feedback: 'Corrected the project name.' };
  for (const status of [201, 200]) {
    assert.deepEqual(await call(tools[3], input, authorized), { evaluationId, feedbackId, status });
  }
  for (const { arguments: [url, request] } of transport.mock.calls) {
    assert.equal(url, testUrl + '/' + evaluationId + '/feedback');
    assert.equal(request.headers.get('Idempotency-Key'), feedbackId);
    assert.deepEqual(JSON.parse(request.body), { feedback: input.feedback });
  }
});

test('a redirect, bad attachment and wrong artifact identity cannot pass as PDF', async (t) => {
  const { call } = setup(t, () => new Response('secret upstream diagnostics', {
    status: 302, headers: { Location: 'https://example.test/' },
  }));
  assert.deepEqual(await call(tools[2], { evaluationId }, authorized), { status: 302, evaluationId });
  for (const [body, contentType, id] of [
    ['<html>', 'text/html', evaluationId],
    ['fake', 'application/pdf', evaluationId],
    [pdf, 'application/pdf', feedbackId],
  ]) {
    const bad = setup(t, () => new Response(body, {
      headers: { 'Content-Type': contentType, 'X-Thingamajob-Resume-Id': id },
    }));
    await assert.rejects(bad.call(tools[2], { evaluationId }, authorized), /Invalid TEST PDF/);
  }
});

test('private owner report and LoT proposal receipts stay on fixed TEST actions', async (t) => {
  const report = { evaluationId, evaluation: { requirements: [{ outcome: 'NOT MET' }] } };
  const proposalReceipts = [{ proposalId: 'fixture-proposal', disposition: 'proposed' }];
  const { call, transport } = setup(t, (url) => url.endsWith('/owner-report')
    ? Response.json(report)
    : Response.json({ evaluationId, feedbackId, proposalReceipts }, { status: 201 }));
  assert.deepEqual(await call('thingamajob_test_owner_report', { evaluationId }, authorized),
    { status: 200, evaluationId, report });
  const proposal = {
    statement: 'Fictional work.', sourceId: 'test-source', locator: 'p. 1',
    jamesContribution: 'Reviewed.', agentContribution: 'Implemented.', stage: 'prototype',
  };
  assert.deepEqual(await call('thingamajob_test_feedback', {
    evaluationId, feedbackId, feedback: 'Fictional note', 'LoT proposals': [proposal],
  }, authorized), { status: 201, evaluationId, feedbackId, proposalReceipts });
  const [[reportUrl, reportRequest], [feedbackUrl, feedbackRequest]] = transport.mock.calls
    .map(({ arguments: args }) => args);
  assert.equal(reportUrl, testUrl + '/' + evaluationId + '/owner-report');
  assert.equal(reportRequest.method, 'GET');
  assert.equal(feedbackUrl, testUrl + '/' + evaluationId + '/feedback');
  assert.deepEqual(JSON.parse(feedbackRequest.body)['LoT proposals'], [proposal]);
});
