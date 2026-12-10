const root = 'https://api-test.djamespoer.com/api/thingamajob/test/v1/resumes';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const maxPdfSize = 2_000_000;

export const tools = Object.freeze([
  'thingamajob_test_health',
  'thingamajob_test_generate',
  'thingamajob_test_get_pdf',
  'thingamajob_test_feedback',
]);

/** Local action scaffold. A transport must supply verified authorization and private secrets. */
export function makeActions({ authorize, loadSecrets, transport }) {
  return async function call(name, input, requestContext) {
    if (!tools.includes(name)) throw new Error('Unknown TEST tool');
    if (!(await authorize(requestContext, name))) throw new Error('Forbidden TEST tool');
    if (!input || typeof input !== 'object' || Array.isArray(input))
      throw new Error('Invalid TEST tool input');

    if (name === 'thingamajob_test_health') {
      only(input, ['nonce']);
      return { status: 'ok', service: 'thingamajob-test', nonce: id(input.nonce) };
    }

    let url = root;
    let method = 'POST';
    let body;
    const headers = new Headers();
    if (name === 'thingamajob_test_generate') {
      only(input, ['evaluationId', 'posting', 'campaignTag']);
      const evaluationId = id(input.evaluationId);
      text(input.posting, 100_000);
      headers.set('Idempotency-Key', evaluationId);
      if (input.campaignTag !== undefined) headers.set('X-Thingamajob-Campaign-Tag', id(input.campaignTag));
      body = { method: 'text', text: input.posting };
    } else if (name === 'thingamajob_test_get_pdf') {
      only(input, ['evaluationId']);
      url += '/' + id(input.evaluationId);
      method = 'GET';
    } else {
      only(input, ['evaluationId', 'feedbackId', 'feedback', 'corrections']);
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
      if (Buffer.byteLength(JSON.stringify(body)) > 16_384) throw new Error('Feedback is too large');
    }

    const { accessId, accessSecret, resumeToken } = await loadSecrets();
    if (![accessId, accessSecret, resumeToken].every((value) => typeof value === 'string' && value))
      throw new Error('TEST bridge credentials are unavailable');
    headers.set('CF-Access-Client-Id', accessId);
    headers.set('CF-Access-Client-Secret', accessSecret);
    headers.set('Authorization', 'Bearer ' + resumeToken);
    if (body) headers.set('Content-Type', 'application/json');

    const evaluationId = id(input.evaluationId);
    const response = await transport(url, {
      method, headers, body: body && JSON.stringify(body), redirect: 'manual',
    });
    if (!response.ok) {
      await response.body?.cancel();
      return {
        status: response.status,
        evaluationId,
        ...(name === 'thingamajob_test_feedback' && { feedbackId: id(input.feedbackId) }),
      };
    }
    if (name === 'thingamajob_test_feedback') {
      await response.body?.cancel();
      if (![200, 201].includes(response.status)) throw new Error('Invalid TEST feedback response');
      return { status: response.status, evaluationId, feedbackId: id(input.feedbackId) };
    }
    if (response.headers.get('Content-Type')?.split(';', 1)[0] !== 'application/pdf'
      || response.headers.get('X-Thingamajob-Resume-Id') !== evaluationId)
      throw new Error('Invalid TEST PDF response');
    const reader = response.body?.getReader();
    if (!reader) throw new Error('Missing TEST PDF body');
    const chunks = [];
    let size = 0;
    try {
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.byteLength;
        if (size > maxPdfSize) throw new Error('TEST PDF is too large');
        chunks.push(part.value);
      }
    } catch (error) {
      await reader.cancel().catch(() => {});
      throw error;
    } finally {
      reader.releaseLock();
    }
    const bytes = Buffer.concat(chunks, size);
    if (bytes.subarray(0, 5).toString('ascii') !== '%PDF-') throw new Error('Invalid TEST PDF bytes');
    return { status: response.status, evaluationId, bytes };
  };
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
