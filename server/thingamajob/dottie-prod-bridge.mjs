import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { open, readFile } from 'node:fs/promises';
import { isAbsolute } from 'node:path';
import { promisify } from 'node:util';
import { makeActions, privateResumeUriPrefix } from './dottie-actions.mjs';
import { fixtureTools } from './dottie-fixture-bridge.mjs';

const execute = promisify(execFile);
const digest = { type: 'string', pattern: '^[a-f0-9]{64}$' };
const description = {
  generate: 'Start one approved résumé evaluation using an exact job description and a pinned canonical revision. Poll PDF retrieval by evaluation ID.',
  get_pdf: 'Check readiness and return only the private PDF download link for this evaluation. Open the link through the same authorized connector.',
  owner_report: 'Retrieve the separate private owner report and canonical revision for this evaluation.',
  feedback: 'Save private résumé feedback or send factual proposals to the existing pending owner review.',
  health: 'Verify production access and read the workspace canonical revision without generating a résumé.',
};

const openLinkTool = {
  name: 'thingamajob_prod_open_pdf_link',
  description: 'Open an existing private résumé link via the connector. Returns the saved PDF and hash without generating or evaluating anything.',
  inputSchema: {
    type: 'object', required: ['uri'], additionalProperties: false,
    properties: { uri: { type: 'string', description: 'Exact private link returned by get_pdf.' } },
  },
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
};

export function productionTools(health) {
  const tools = [health, ...fixtureTools].map((tool) => {
    const action = tool.name.replace('thingamajob_test_', '');
    const inputSchema = action === 'generate' ? {
      ...tool.inputSchema,
      required: [...tool.inputSchema.required, 'truthDigest'],
      properties: { ...tool.inputSchema.properties, truthDigest: digest },
    } : action === 'health' ? {
      ...tool.inputSchema,
      properties: { ...tool.inputSchema.properties, fromTruthDigest: {
        type: 'string', pattern: '^(initial|[a-f0-9]{64})$',
        description: 'Private LoT sync cursor. Omit for health only. Use initial once if no saved base exists.',
      } },
    } : tool.inputSchema;
    return { ...tool, name: 'thingamajob_prod_' + action, description: description[action], inputSchema };
  });
  return [...tools, openLinkTool];
}

export function createProductionBridge(credentialReader, oneRunGate, dependencies = {}) {
  if (typeof credentialReader !== 'string' || !isAbsolute(credentialReader))
    throw new Error('A private production credential reader is required');
  if (oneRunGate !== undefined && (typeof oneRunGate !== 'string' || !isAbsolute(oneRunGate)))
    throw new Error('The one-run gate requires an absolute private path');
  const context = Symbol('private production caller');
  const call = makeActions({
    dataMode: 'PROD',
    authorize: (candidate) => candidate === context,
    loadSecrets: dependencies.loadSecrets ?? (async () => {
      const { stdout } = await execute('pwsh', ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', credentialReader],
        { windowsHide: true, timeout: 10_000, maxBuffer: 16_384 });
      return JSON.parse(stdout);
    }),
    transport: dependencies.transport ?? fetch,
  });
  async function readResource(uri) {
    if (typeof uri !== 'string' || !uri.startsWith(privateResumeUriPrefix)) throw new Error('Invalid private link');
    const evaluationId = uri.slice(privateResumeUriPrefix.length);
    const result = await call('thingamajob_prod_read_resource', { evaluationId }, context);
    if (!result.bytes) throw new Error('The private PDF is not ready or is unavailable');
    return { evaluationId, bytes: result.bytes };
  }
  const resourceContent = (uri, bytes) => ({ uri, mimeType: 'application/pdf', blob: bytes.toString('base64') });
  let pending;
  let latest;
  const invoke = async (name, input) => {
    if (name === openLinkTool.name) {
      if (!input || Object.keys(input).join(',') !== 'uri') throw new Error('Supply the private link only');
      const { evaluationId, bytes } = await readResource(input.uri);
      const structuredContent = {
        dataMode: 'PROD', evaluationId, byteLength: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex'),
      };
      return { structuredContent, content: [
        { type: 'text', text: JSON.stringify(structuredContent) },
        { type: 'resource', resource: resourceContent(input.uri, bytes) },
      ] };
    }
    const action = name.replace('thingamajob_prod_', 'thingamajob_test_');
    let result;
    if (action === 'thingamajob_test_generate') {
      const { evaluationId, truthDigest, posting, campaignTag = evaluationId } = input;
      const id = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
      if (![evaluationId, campaignTag].every((value) => typeof value === 'string' && id.test(value))
        || typeof truthDigest !== 'string' || !new RegExp(digest.pattern).test(truthDigest)
        || typeof posting !== 'string' || !posting.trim() || posting.length > 100_000)
        throw new Error('Invalid production generation request');
      if (pending || latest?.evaluationId === evaluationId)
        return wrap({ status: 409, evaluationId, next: 'Use PDF retrieval only.' });
      if (oneRunGate) {
        let approvedDigest;
        try {
          approvedDigest = (await readFile(oneRunGate + '.ready', 'utf8')).trim();
        } catch (error) {
          if (error?.code !== 'ENOENT') throw error;
          return wrap({ status: 409, evaluationId, next: 'The cost test is on hold pending authorization for one exact posting.' });
        }
        const postingDigest = createHash('sha256').update(posting, 'utf8').digest('hex');
        if (approvedDigest !== postingDigest)
          return wrap({ status: 403, evaluationId, next: 'Only the approved exact posting can use this generation allowance.' });
        try {
          // Persist before dispatch. A timeout, crash or retry cannot grant another generation.
          const marker = await open(oneRunGate, 'wx');
          try {
            await marker.writeFile(evaluationId + '\n');
          } finally {
            await marker.close();
          }
        } catch (error) {
          if (error?.code !== 'EEXIST') throw error;
          return wrap({ status: 409, evaluationId, next: 'The cost-test generation allowance has been used. Wait for James to approve further generation.' });
        }
      }
      pending = call(action, { ...input, campaignTag }, context);
      void pending.then(({ status }) => { latest = { evaluationId, status }; })
        .catch(() => { latest = { evaluationId, status: 'unconfirmed' }; })
        .finally(() => { pending = undefined; });
      result = { status: 202, evaluationId, campaignTag, next: 'Use PDF retrieval only.' };
    } else {
      result = await call(action, input, context);
      if (result.status === 404 && latest?.evaluationId === result.evaluationId)
        result.generationStatus = latest.status;
    }
    return wrap(result);
  };
  return Object.assign(invoke, {
    async readResource(uri) {
      const { bytes } = await readResource(uri);
      return { contents: [resourceContent(uri, bytes)] };
    },
  });
}

function wrap(result) {
  const structuredContent = { dataMode: 'PROD', ...result };
  const content = result.downloadUrl
    ? [{ type: 'resource_link', uri: result.downloadUrl, name: 'Private résumé PDF', mimeType: 'application/pdf' }]
    : [{ type: 'text', text: JSON.stringify(structuredContent) }];
  return { content, structuredContent };
}
