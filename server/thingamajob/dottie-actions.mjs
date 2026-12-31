const root = 'https://api-test.djamespoer.com/api/thingamajob/test/v1/resumes';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const maxPdfSize = 2_000_000;
export const privateResumeUriPrefix = 'thingamajob://private/resumes/';

// Match the server's JSON envelope limit before reserving an application.
export function fitsTeamPosting(posting) {
  return typeof posting === 'string' && !!posting.trim() && posting.length <= 1_100_000 &&
    Buffer.byteLength(JSON.stringify({ method: 'text', text: posting })) <= 1_100_000;
}

export const tools = Object.freeze([
  'thingamajob_test_health',
  'thingamajob_test_generate',
  'thingamajob_test_get_pdf',
  'thingamajob_test_feedback',
  'thingamajob_test_owner_report',
]);

/** Local action scaffold. A transport must supply verified authorization and private secrets. */
export function makeActions({ authorize, loadSecrets, transport, dataMode = 'TEST' }) {
  if (!['TEST', 'PROD'].includes(dataMode)) throw new Error('Invalid integration data mode');
  const production = dataMode === 'PROD';
  const endpoint = production ? root.replace('/test/v1/', '/prod/v1/') : root;
  return async function call(name, input, requestContext) {
    if (!tools.includes(name) && !(production && [
      'thingamajob_prod_read_resource', 'thingamajob_prod_application',
    ].includes(name))) throw new Error('Unknown Thingamajob action');
    if (!(await authorize(requestContext, name))) throw new Error('Forbidden TEST tool');
    if (!input || typeof input !== 'object' || Array.isArray(input))
      throw new Error('Invalid TEST tool input');

    if (!production && name === 'thingamajob_test_health') {
      only(input, ['nonce']);
      return { status: 'ok', service: 'thingamajob-test', nonce: id(input.nonce) };
    }

    let url = endpoint;
    let method = 'POST';
    let body;
    const headers = new Headers();
    const application = name === 'thingamajob_prod_application';
    if (application) {
      only(input, ['action', 'applicationId', 'requestKey', 'fallback', 'card', 'expectedRevision',
        'previewHash', 'evaluationId', 'trackerUrl', 'websiteUrl', 'postingDigest', 'truthDigest']);
      url += '/application';
      body = input;
      if (Buffer.byteLength(JSON.stringify(body)) > 24_576) throw new Error('Application payload is too large');
    } else if (name === 'thingamajob_test_health') {
      only(input, ['nonce', 'fromTruthDigest']);
      id(input.nonce);
      if (input.fromTruthDigest !== undefined) {
        if (input.fromTruthDigest !== 'initial' &&
          (typeof input.fromTruthDigest !== 'string' || !/^[a-f0-9]{64}$/.test(input.fromTruthDigest)))
          throw new Error('Invalid saved LoT digest');
        headers.set('X-Thingamajob-Sync-From', input.fromTruthDigest);
      }
      url += '/health';
      method = 'GET';
    } else if (name === 'thingamajob_test_generate') {
      only(input, ['evaluationId', 'posting', 'campaignTag', ...(production ? ['truthDigest', 'managedApplication'] : [])]);
      if (production) {
        if (typeof input.truthDigest !== 'string' || !/^[a-f0-9]{64}$/.test(input.truthDigest))
          throw new Error('A pinned canonical revision is required');
        headers.set('X-Thingamajob-Truth-Digest', input.truthDigest);
        if (input.managedApplication === true) headers.set('X-Thingamajob-Managed-Application', '1');
      }
      const evaluationId = id(input.evaluationId);
      if (production) {
        if (!fitsTeamPosting(input.posting)) throw new Error('Invalid or oversized internal posting');
      } else text(input.posting, 100_000);
      headers.set('Idempotency-Key', evaluationId);
      if (input.campaignTag !== undefined) headers.set('X-Thingamajob-Campaign-Tag', id(input.campaignTag));
      body = { method: 'text', text: input.posting };
    } else if (name === 'thingamajob_test_get_pdf' || name === 'thingamajob_test_owner_report'
      || name === 'thingamajob_prod_read_resource') {
      only(input, ['evaluationId']);
      url += '/' + id(input.evaluationId);
      if (name === 'thingamajob_test_owner_report') url += '/owner-report';
      method = production && name === 'thingamajob_test_get_pdf' ? 'HEAD' : 'GET';
    } else {
      only(input, ['evaluationId', 'feedbackId', 'feedback', 'corrections', 'LoT proposals']);
      url += '/' + id(input.evaluationId) + '/feedback';
      headers.set('Idempotency-Key', id(input.feedbackId));
      text(input.feedback, 4000);
      body = { feedback: input.feedback };
      if (input.corrections !== undefined) {
        if (!Array.isArray(input.corrections) || input.corrections.length > 12)
          throw new Error('Invalid corrections');
        body.corrections = input.corrections.map((entry) => {
          if (!entry || typeof entry !== 'object' || Array.isArray(entry))
            throw new Error('Invalid correction');
          only(entry, ['original', 'corrected']);
          text(entry.original, 1000, true);
          text(entry.corrected, 1000, true);
          if (entry.original.trim() === entry.corrected.trim())
            throw new Error('Invalid correction');
          return { original: entry.original, corrected: entry.corrected };
        });
      }
      if (input['LoT proposals'] !== undefined) {
        if (!Array.isArray(input['LoT proposals']) || input['LoT proposals'].length > 4)
          throw new Error('Invalid LoT proposals');
        body['LoT proposals'] = input['LoT proposals'].map((proposal) => {
          if (!proposal || typeof proposal !== 'object' || Array.isArray(proposal))
            throw new Error('Invalid LoT proposal');
          only(proposal, ['statement', 'sourceId', 'locator', 'jamesContribution', 'agentContribution', 'stage']);
          text(proposal.statement, 2000);
          text(proposal.sourceId, 100);
          text(proposal.locator, 1000);
          text(proposal.jamesContribution, 300);
          text(proposal.agentContribution, 300);
          if (!['planned', 'prototype', 'shipped'].includes(proposal.stage))
            throw new Error('Invalid LoT maturity');
          return proposal;
        });
      }
      if (Buffer.byteLength(JSON.stringify(body)) > 16_384) throw new Error('Feedback is too large');
    }

    const { accessId, accessSecret, resumeToken } = await loadSecrets();
    if (![accessId, accessSecret, resumeToken].every((value) => typeof value === 'string' && value))
      throw new Error('TEST bridge credentials are unavailable');
    headers.set('CF-Access-Client-Id', accessId);
    headers.set('CF-Access-Client-Secret', accessSecret);
    headers.set('Authorization', 'Bearer ' + resumeToken);
    if (body) headers.set('Content-Type', 'application/json');

    const evaluationId = name === 'thingamajob_test_health' || application ? undefined : id(input.evaluationId);
    const response = await transport(url, {
      method, headers, body: body && JSON.stringify(body), redirect: 'manual',
    });
    if (application) return { ...await jsonResult(response, 24_576), status: response.status };
    if (!response.ok) {
      if (name === 'thingamajob_test_health' && response.status === 409) return jsonResult(response, 4096);
      if (production && name === 'thingamajob_test_owner_report' && response.status === 409) {
        const failure = await jsonResult(response, 16_384);
        return { status: 409, evaluationId, ...(failure.status === 'failed' &&
          failure.dataMode === dataMode && failure.evaluationId === evaluationId && { failure }) };
      }
      if (method === 'HEAD') return { status: response.status, evaluationId,
        retryable: response.headers.get('X-Thingamajob-Retryable') === 'true',
        ...(response.headers.has('Retry-After') && { retryAfterSeconds: Number(response.headers.get('Retry-After')) }) };
      await response.body?.cancel();
      return {
        status: response.status,
        evaluationId,
        ...(name === 'thingamajob_test_feedback' && { feedbackId: id(input.feedbackId) }),
      };
    }
    if (name === 'thingamajob_test_health') {
      const proof = await jsonResult(response, input.fromTruthDigest === undefined ? 4096 : maxPdfSize);
      if (proof.dataMode !== 'PROD' || typeof proof.truthDigest !== 'string' || !/^[a-f0-9]{64}$/.test(proof.truthDigest))
        throw new Error('Invalid production workspace response');
      return { status: 'ok', dataMode, truthDigest: proof.truthDigest, nonce: input.nonce,
        ...(proof.evaluationMode === 'lookup-luna' && { evaluationMode: proof.evaluationMode,
          evaluationModel: proof.evaluationModel, writingModel: proof.writingModel }),
        ...(proof.sync && { sync: proof.sync }) };
    }
    if (production && name === 'thingamajob_test_generate') {
      if (response.headers.get('Content-Type')?.split(';', 1)[0] === 'application/pdf'
        && response.headers.get('X-Thingamajob-Resume-Id') === evaluationId
        && response.headers.get('X-Thingamajob-Data-Mode') === dataMode) {
        await response.body?.cancel();
        return { status: response.status, evaluationId };
      }
      const receipt = await jsonResult(response, 4096);
      if (receipt.dataMode !== dataMode || receipt.evaluationId !== evaluationId)
        throw new Error('Invalid production generation receipt');
      return { status: response.status, evaluationId };
    }
    if (name === 'thingamajob_test_owner_report') {
      const report = await jsonResult(response, maxPdfSize);
      if (report.evaluationId !== evaluationId || (production && report.dataMode !== dataMode)) throw new Error('Invalid TEST owner report identity');
      return { status: response.status, evaluationId, report };
    }
    if (name === 'thingamajob_test_feedback') {
      const feedbackId = id(input.feedbackId);
      if (![200, 201].includes(response.status)) throw new Error('Invalid TEST feedback response');
      if (body['LoT proposals']?.length) {
        const receipt = await jsonResult(response, 16_384);
        if (receipt.evaluationId !== evaluationId || receipt.feedbackId !== feedbackId
          || !Array.isArray(receipt.proposalReceipts))
          throw new Error('Invalid TEST proposal receipt');
        return { status: response.status, evaluationId, feedbackId, proposalReceipts: receipt.proposalReceipts };
      }
      await response.body?.cancel();
      return { status: response.status, evaluationId, feedbackId };
    }
    if (response.headers.get('Content-Type')?.split(';', 1)[0] !== 'application/pdf'
      || response.headers.get('X-Thingamajob-Resume-Id') !== evaluationId
      || (production && response.headers.get('X-Thingamajob-Data-Mode') !== dataMode))
      throw new Error('Invalid TEST PDF response');
    if (method === 'HEAD') return { status: response.status, evaluationId, downloadUrl: privateResumeUriPrefix + evaluationId };
    const bytes = await readBody(response, maxPdfSize);
    if (bytes.subarray(0, 5).toString('ascii') !== '%PDF-') throw new Error('Invalid TEST PDF bytes');
    return { status: response.status, evaluationId, bytes };
  };
}

async function jsonResult(response, limit) {
  if (response.headers.get('Content-Type')?.split(';', 1)[0] !== 'application/json')
    throw new Error('Invalid TEST JSON response');
  const bytes = await readBody(response, limit);
  return JSON.parse(bytes.toString('utf8'));
}

async function readBody(response, limit) {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Missing TEST response body');
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > limit) throw new Error('TEST response is too large');
      chunks.push(part.value);
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, size);
}

function only(input, allowed) {
  if (Object.keys(input).some((key) => !allowed.includes(key))) throw new Error('Unknown TEST input field');
}

function id(value) {
  if (typeof value !== 'string' || !uuid.test(value)) throw new Error('Expected a v4 UUID');
  return value.toLowerCase();
}

function text(value, max, empty = false) {
  if (typeof value !== 'string' || value.length > max || (!empty && !value.trim()))
    throw new Error('Invalid TEST text');
}
