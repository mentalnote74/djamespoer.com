import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, open } from 'node:fs/promises';
import { join, isAbsolute } from 'node:path';
import { promisify } from 'node:util';
import { makeActions } from './dottie-actions.mjs';
import { fixture, fixtureTools } from './dottie-fixture-bridge.mjs';

const execute = promisify(execFile);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const feedbackText = 'Private TEST audit of the fictional posting. No employer submission.';
export const liveTools = fixtureTools.map((tool) => ({
  ...tool,
  description: tool.description.replace('Fictional fixture only. ', 'One authorized private live TEST run using a fictional posting and the owner LoT. ').replaceAll('fictional PDF', 'private PDF').replace('fictional owner report', 'private owner report').replace('fixed fictional feedback receipt', 'fixed private audit note'),
  ...(tool.name === 'thingamajob_test_feedback' && {
    inputSchema: {
      type: 'object', additionalProperties: false,
      required: ['evaluationId', 'feedbackId', 'feedback'],
      properties: Object.fromEntries(Object.entries(tool.inputSchema.properties).filter(([key]) => key !== 'LoT proposals')),
    },
  }),
}));

export function createLiveBridge(config, dependencies = {}) {
  const { evaluationId, campaignTag, feedbackId, stateDir, credentialReader } = config;
  if (![evaluationId, campaignTag, feedbackId].every((id) => typeof id === 'string' && uuid.test(id))
    || new Set([evaluationId, campaignTag, feedbackId]).size !== 3
    || !isAbsolute(stateDir) || !isAbsolute(credentialReader))
    throw new Error('Invalid private one-run configuration');

  const loadSecrets = dependencies.loadSecrets ?? (async () => {
    try {
      const { stdout } = await execute('pwsh', ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', credentialReader],
        { windowsHide: true, timeout: 10_000, maxBuffer: 16_384 });
      return JSON.parse(stdout);
    } catch {
      throw new Error('Private TEST credential reader failed');
    }
  });
  const context = Symbol('private live transport');
  const call = makeActions({
    authorize: (candidate) => candidate === context,
    loadSecrets,
    transport: dependencies.transport ?? fetch,
  });
  let generation = 'idle';
  const marker = join(stateDir, evaluationId + '.started');
  const addResult = (result) => {
    const { bytes, ...metadata } = result;
    const structuredContent = {
      ...metadata, mode: 'private-live-test',
      ...(bytes && {
        fileName: 'dottie-private-test-' + evaluationId + '.pdf',
        byteLength: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex'),
      }),
    };
    const content = [{ type: 'text', text: JSON.stringify(structuredContent) }];
    if (bytes) content.push({
      type: 'resource',
      resource: { uri: 'urn:thingamajob:private-test:' + evaluationId, mimeType: 'application/pdf', blob: bytes.toString('base64') },
    });
    return { content, structuredContent };
  };
  return async (name, input) => {
    if (input?.evaluationId !== evaluationId) throw new Error('Only the approved TEST evaluation is available');
    if (name === 'thingamajob_test_generate') {
      if (input.posting !== fixture.posting || input.campaignTag !== campaignTag
        || Object.keys(input).sort().join(',') !== 'campaignTag,evaluationId,posting')
        throw new Error('Only the exact approved fictional posting is permitted');
      await mkdir(stateDir, { recursive: true });
      try {
        const file = await open(marker, 'wx');
        await file.close();
      } catch (error) {
        if (error?.code !== 'EEXIST') throw error;
        return addResult({ status: 409, evaluationId, generation, next: 'Use PDF retrieval only' });
      }
      generation = 'running';
      void call(name, input, context).then((result) => {
        generation = result.status === 200 ? 'complete' : 'worker-status-' + result.status;
      }).catch(() => { generation = 'unconfirmed'; });
      return addResult({ status: 202, evaluationId, generation, next: 'Use PDF retrieval only' });
    }
    if (name === 'thingamajob_test_feedback'
      && (input.feedbackId !== feedbackId || input.feedback !== feedbackText
        || Object.keys(input).sort().join(',') !== 'evaluationId,feedback,feedbackId'))
      throw new Error('Only the fixed private audit note is permitted');
    const result = await call(name, input, context);
    return addResult({ ...result, generation });
  };
}
