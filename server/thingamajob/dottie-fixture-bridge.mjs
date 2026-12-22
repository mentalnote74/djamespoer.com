import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { makeActions } from './dottie-actions.mjs';

export const fixture = {
  evaluationId: '848863bf-8c54-4d61-9047-404ac7e35e6e',
  campaignTag: 'c7ebf5bf-d647-4ee1-baf1-8217dcc66a31',
  feedbackId: '1273a457-ccbb-4866-9bfc-69e80bbca80c',
  posting: 'Fictional test posting: Frontend Engineer at Example Studio. Requires a shipped React project, accessible form design, a related degree, and production Rust delivery. No application is to be submitted.',
  proposal: {
    statement: 'Built a fictional scheduling dashboard prototype.',
    sourceId: 'fictional-dottie-source', locator: 'Fictional artifact, p. 1',
    jamesContribution: 'Reviewed the keyboard interaction in the simulated example.',
    agentContribution: 'Built the simulated prototype.', stage: 'prototype',
  },
};
const { evaluationId, campaignTag, posting, feedbackId } = fixture;
const root = 'https://api-test.djamespoer.com/api/thingamajob/test/v1/resumes';
const fileName = 'dottie-fictional-fixture.pdf';
const uri = 'urn:thingamajob:fixture:' + evaluationId;

const id = { type: 'string', format: 'uuid' };
const entry = (name, description, properties, required, readOnlyHint = true) => ({
  name, description: 'Fictional fixture only. ' + description,
  inputSchema: { type: 'object', properties, required, additionalProperties: false },
  annotations: { readOnlyHint, destructiveHint: false, openWorldHint: false },
});
const text = { type: 'string' };
export const fixtureTools = [
  entry('thingamajob_test_generate', 'Submit the exact fixed posting and return the fictional PDF.', {
    evaluationId: id, campaignTag: id, posting: text,
  }, ['evaluationId', 'campaignTag', 'posting'], false),
  entry('thingamajob_test_get_pdf', 'Retrieve the same fictional PDF by evaluation ID.',
    { evaluationId: id }, ['evaluationId']),
  entry('thingamajob_test_owner_report', 'Read the separate fictional owner report by evaluation ID.',
    { evaluationId: id }, ['evaluationId']),
  entry('thingamajob_test_feedback', 'Record or replay the fixed fictional feedback receipt.', {
    evaluationId: id, feedbackId: id, feedback: text,
    'LoT proposals': {
      type: 'array', maxItems: 1,
      items: {
        type: 'object', additionalProperties: false,
        properties: Object.fromEntries(Object.keys(fixture.proposal).map((key) => [key, text])),
        required: Object.keys(fixture.proposal),
      },
    },
  }, ['evaluationId', 'feedbackId', 'feedback'], false),
];

export async function createFixtureBridge(file) {
  const pdf = await readFile(file);
  if (!pdf.subarray(0, 5).equals(Buffer.from('%PDF-')) || pdf.length > 2_000_000)
    throw new Error('Invalid local fictional PDF');
  const sha256 = createHash('sha256').update(pdf).digest('hex');
  const { PDFDocument, PDFDict, PDFName, PDFString } = await import('pdf-lib');
  const doc = await PDFDocument.load(pdf);
  const annotation = doc.getPage(0).node.Annots()?.lookup(0, PDFDict);
  if (!annotation) throw new Error('Missing fixture portfolio annotation');
  const action = annotation.lookup(PDFName.of('A'), PDFDict);
  const target = new URL(action.lookup(PDFName.of('URI'), PDFString).decodeText());
  if (target.origin !== 'https://djamespoer.com' || target.pathname !== '/'
    || target.searchParams.get('utm_term') !== evaluationId
    || target.searchParams.get('utm_content') !== 'header-site.' + campaignTag)
    throw new Error('Fixture attribution mismatch');

  let prepared = false;
  let receipt;
  const response = () => new Response(pdf, {
    headers: { 'Content-Type': 'application/pdf', 'X-Thingamajob-Resume-Id': evaluationId },
  });
  const context = Symbol('fixture stdio');
  const call = makeActions({
    authorize: (presented) => presented === context,
    // These inert placeholders go only to the in-process adapter below.
    loadSecrets: () => ({ accessId: 'fixture', accessSecret: 'fixture', resumeToken: 'fixture' }),
    async transport(url, request) {
      const path = root + '/' + evaluationId;
      if (url === root && request.method === 'POST') {
        if (request.headers.get('Idempotency-Key') !== evaluationId
          || request.headers.get('X-Thingamajob-Campaign-Tag') !== campaignTag
          || JSON.parse(request.body).text !== posting) return new Response(null, { status: 400 });
        prepared = true;
        return response();
      }
      if (!prepared) return new Response(null, { status: 409 });
      if (url === path && request.method === 'GET') return response();
      if (url === path + '/owner-report' && request.method === 'GET') return Response.json({
        evaluationId, fixture: true, jobDescription: posting,
        evaluation: { requirements: [
          { requirement: 'Shipped React project', outcome: 'MET' },
          { requirement: 'Accessible form design', outcome: 'MET' },
          { requirement: 'Related degree', outcome: 'MET' },
          { requirement: 'Production Rust delivery', outcome: 'NOT MET' },
        ] },
      });
      if (url === path + '/feedback' && request.method === 'POST'
        && request.headers.get('Idempotency-Key') === feedbackId) {
        const body = JSON.parse(request.body);
        if (body.feedback !== 'Fictional fixture audit: retain the keyboard interaction evidence.'
          || JSON.stringify(body['LoT proposals']) !== JSON.stringify([fixture.proposal]))
          return new Response(null, { status: 400 });
        const status = receipt ? 200 : 201;
        receipt ??= {
          evaluationId, feedbackId,
          proposalReceipts: [{ proposalId: 'fictional-pending-proposal', disposition: 'proposed' }],
        };
        return Response.json(receipt, { status });
      }
      return new Response(null, { status: 404 });
    },
  });

  return async (name, input) => {
    const result = await call(name, input, context);
    const { bytes, ...receipt } = result;
    const structuredContent = {
      ...receipt, mode: 'fictional-fixture',
      ...(bytes && { fileName, sha256, byteLength: bytes.length }),
    };
    const content = [{ type: 'text', text: JSON.stringify(structuredContent) }];
    if (bytes) content.push({
      type: 'resource', resource: {
        uri, mimeType: 'application/pdf', blob: bytes.toString('base64'),
      },
    });
    return { structuredContent, content };
  };
}
