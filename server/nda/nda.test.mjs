import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';

await mkdir('tmp/unit', { recursive: true });
await build({
  entryPoints: ['server/nda/nda.ts'],
  outfile: 'tmp/unit/nda.mjs',
  bundle: true,
  format: 'esm',
  platform: 'node',
});
const nda = await import('../../tmp/unit/nda.mjs');

const origin = 'https://djamespoer.com';
const pdf = (...chunks) => {
  const parts = chunks.length ? chunks : [Buffer.from('%PDF-1.7\n')];
  return Buffer.concat(parts.map((part) => (Buffer.isBuffer(part) ? part : Buffer.from(part))));
};

function memoryBucket() {
  const objects = new Map();
  return {
    objects,
    async put(key, value, options) {
      const bytes = typeof value === 'string' ? Buffer.from(value) : Buffer.from(value);
      objects.set(key, { bytes, options });
    },
    async delete() {
      throw new Error('signed NDAs are not deleted');
    },
  };
}

function setup(overrides = {}) {
  const bucket = memoryBucket();
  const mail = [];
  const fetches = [];
  const env = {
    NDA_FILES: bucket,
    NDA_LIMITER: { limit: async () => ({ success: true }) },
    TURNSTILE_SECRET_KEY: 'turnstile-secret',
    TURNSTILE_SITE_KEY: 'site-key',
    NDA_EMAIL: { send: async (message) => void mail.push(message) },
    NDA_EMAIL_TO: 'james@example.test',
    ...overrides,
  };
  const deps = {
    now: () => new Date('2026-12-14T15:04:00.000Z'),
    randomId: () => 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
    fetch: async (url, init) => {
      fetches.push({ url: String(url), body: String(init?.body ?? '') });
      const ok = !String(init?.body ?? '').includes('response=bad-token');
      return new Response(JSON.stringify({ success: ok }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    },
  };
  return { env, deps, bucket, mail, fetches };
}

function upload(fields, bytes, { type = 'application/pdf', filename = 'signed.pdf', originHeader = origin } = {}) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  form.set('file', new File([bytes], filename, { type }));
  return new Request(origin + '/api/nda', {
    method: 'POST',
    headers: { Origin: originHeader },
    body: form,
  });
}

const validFields = {
  name: 'Ada Lovelace',
  email: 'ada@example.test',
  company: 'Analytical Engines',
  consent: 'yes',
  turnstile: 'token',
};

test('alias paths permanently redirect to /nda and the canonical path does not', () => {
  for (const path of ['/NDA', '/NDA/', '/non-disclosure-agreement', '/Non-Disclosure-Agreement/']) {
    const response = nda.ndaAliasRedirect(new URL(path, origin));
    assert.equal(response.status, 301);
    assert.equal(response.headers.get('Location'), '/nda');
  }
  assert.equal(nda.ndaAliasRedirect(new URL('/nda', origin)), null);
  assert.equal(nda.ndaAliasRedirect(new URL('/nda/', origin)), null);
  assert.equal(nda.ndaAliasRedirect(new URL('/engineering', origin)), null);
});

test('GET /api/nda returns the public site key and not the secret', async () => {
  const { env, deps } = setup();
  const response = await nda.handleNda(new Request(origin + '/api/nda'), env, deps);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.siteKey, 'site-key');
  assert.equal(body.templateVersion, nda.NDA_TEMPLATE_VERSION);
  assert.equal(body.maxBytes, nda.NDA_MAX_BYTES);
  assert.equal(JSON.stringify(body).includes('turnstile-secret'), false);
});

test('a valid PDF is stored unchanged, with an 11-year review date and no legal hold', async () => {
  const { env, deps, bucket, mail, fetches } = setup();
  const bytes = pdf('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n');
  const response = await nda.handleNda(upload(validFields, bytes), env, deps);
  const receipt = await response.json();
  assert.equal(response.status, 201);
  assert.equal(receipt.templateVersion, '2026-12-14');
  assert.equal(receipt.uploadedAt, '2026-12-14T15:04:00.000Z');
  assert.match(receipt.sha256, /^[0-9a-f]{64}$/);
  assert.equal(JSON.stringify(receipt).includes('objectKey'), false);
  assert.equal(fetches.length, 1);
  assert.equal(fetches[0].body.includes('remoteip='), false);

  const pdfObject = bucket.objects.get('signed/2026-12-14/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee.pdf');
  assert.ok(pdfObject);
  assert.deepEqual(pdfObject.bytes, bytes);
  assert.equal(pdfObject.options.customMetadata.sha256, receipt.sha256);
  assert.equal(pdfObject.options.customMetadata.legalHold, 'false');

  const record = JSON.parse(
    bucket.objects.get('records/2026-12-14/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee.json').bytes.toString(),
  );
  assert.equal(record.retention, 'indefinite');
  assert.equal(record.legalHold, false);
  assert.equal(record.retainUntil, '2037-12-14T15:04:00.000Z');
  assert.equal(record.signer.company, 'Analytical Engines');
  assert.equal(record.sha256, receipt.sha256);
  assert.equal(record.byteLength, bytes.length);
  assert.equal('ip' in record, false);
  assert.deepEqual(mail.map((message) => message.to), ['james@example.test']);
  assert.match(mail[0].text, new RegExp(receipt.sha256));
  assert.match(mail[0].text, /Ada Lovelace/);
  assert.equal(mail[0].text.includes('%PDF'), false);
  assert.equal(nda.retentionReviewWindowOpen(record, new Date('2037-12-14T15:03:59.000Z')), false);
  assert.equal(nda.retentionReviewWindowOpen(record, new Date('2037-12-14T15:04:00.000Z')), true);
  assert.equal(nda.retentionReviewWindowOpen({ ...record, legalHold: true }, new Date('2040-01-01T00:00:00.000Z')), false);
});

test('a preamble before %PDF- is accepted and a header past the first 1024 bytes is not', async () => {
  const { env, deps, bucket } = setup();
  const early = await nda.handleNda(upload(validFields, pdf('XXXXX', '%PDF-1.4\n')), env, deps);
  assert.equal(early.status, 201);
  assert.equal(bucket.objects.size, 2);

  const late = Buffer.alloc(1030, 0x20);
  late.set(Buffer.from('%PDF-'), 1024);
  const rejected = await nda.handleNda(upload(validFields, late), env, deps);
  assert.equal(rejected.status, 415);
  assert.equal((await rejected.json()).error, 'invalid_file');
});

test('type and magic must both say PDF', async () => {
  const { env, deps, bucket } = setup();
  const html = await nda.handleNda(
    upload(validFields, Buffer.from('<html></html>'), { type: 'application/pdf' }),
    env,
    deps,
  );
  assert.equal((await html.json()).error, 'invalid_file');
  const renamed = await nda.handleNda(
    upload(validFields, pdf(), { type: 'image/png', filename: 'signed.pdf' }),
    env,
    deps,
  );
  assert.equal((await renamed.json()).error, 'invalid_file');
  const generic = await nda.handleNda(
    upload(validFields, pdf(), { type: 'application/octet-stream', filename: 'signed.PDF' }),
    env,
    deps,
  );
  assert.equal(generic.status, 201);
  assert.equal(bucket.objects.size, 2);
});

test('name, email, company, and the section 15.8 consent are required', async () => {
  const { env, deps, bucket } = setup();
  const cases = [
    [{ ...validFields, name: '  ' }, 'invalid_name'],
    [{ ...validFields, email: 'not-an-email' }, 'invalid_email'],
    [{ ...validFields, company: 'x'.repeat(161) }, 'invalid_company'],
    [{ ...validFields, consent: 'true' }, 'consent_required'],
  ];
  for (const [fields, error] of cases) {
    const response = await nda.handleNda(upload(fields, pdf()), env, deps);
    assert.equal((await response.json()).error, error);
  }
  const omitted = { ...validFields };
  delete omitted.company;
  const response = await nda.handleNda(upload(omitted, pdf()), env, deps);
  assert.equal(response.status, 201);
  const record = [...bucket.objects.values()].map((entry) => entry.bytes.toString()).find((text) => text.includes('schemaVersion'));
  assert.equal(JSON.parse(record).signer.company, null);
});

test('oversized uploads and failed person checks store nothing', async () => {
  const { env, deps, bucket, fetches } = setup();
  const huge = Buffer.concat([Buffer.from('%PDF-'), Buffer.alloc(nda.NDA_MAX_BYTES)]);
  const tooBig = await nda.handleNda(upload(validFields, huge), env, deps);
  assert.equal(tooBig.status, 413);
  assert.equal(bucket.objects.size, 0);

  const bad = await nda.handleNda(upload({ ...validFields, turnstile: 'bad-token' }, pdf()), env, deps);
  assert.equal((await bad.json()).error, 'turnstile_failed');
  assert.equal(bucket.objects.size, 0);
  assert.equal(fetches.length, 1);
});

test('rate limits, other origins, and a missing archive refuse the upload before storage', async () => {
  const limited = setup({ NDA_LIMITER: { limit: async () => ({ success: false }) } });
  const rate = await nda.handleNda(upload(validFields, pdf()), limited.env, limited.deps);
  assert.equal(rate.status, 429);
  assert.equal(limited.bucket.objects.size, 0);
  assert.equal(limited.fetches.length, 0);

  const cross = setup();
  const foreign = await nda.handleNda(
    upload(validFields, pdf(), { originHeader: 'https://example.test' }),
    cross.env,
    cross.deps,
  );
  assert.equal(foreign.status, 403);
  assert.equal(cross.bucket.objects.size, 0);

  const unready = setup({ NDA_FILES: undefined, TURNSTILE_SECRET_KEY: undefined });
  const down = await nda.handleNda(upload(validFields, pdf()), unready.env, unready.deps);
  assert.equal(down.status, 503);
  assert.equal(unready.fetches.length, 0);
});

test('a failed notice still confirms the upload, and the tip mailer is the fallback', async () => {
  const failed = setup({
    NDA_EMAIL: {
      send: async () => {
        throw new Error('mail down');
      },
    },
  });
  const response = await nda.handleNda(upload(validFields, pdf()), failed.env, failed.deps);
  assert.equal(response.status, 201);
  assert.equal(failed.bucket.objects.size, 2);

  const tip = [];
  const fallback = setup({
    NDA_EMAIL: undefined,
    NDA_EMAIL_TO: undefined,
    TIP_EMAIL: { send: async (message) => void tip.push(message) },
    TIP_EMAIL_TO: 'james@example.test',
    TIP_EMAIL_FROM: 'tips@djamespoer.com',
  });
  const sent = await nda.handleNda(upload(validFields, pdf()), fallback.env, fallback.deps);
  assert.equal(sent.status, 201);
  assert.equal(tip[0].from, 'tips@djamespoer.com');
  assert.match(tip[0].subject, /Ada Lovelace/);
});

test('Feb 29 rolls forward and a review stays closed during a legal hold', () => {
  assert.equal(nda.earliestRetainUntil(new Date('2024-02-29T12:00:00.000Z')), '2035-03-01T12:00:00.000Z');
  assert.equal(nda.declaredBodyTooLarge(null), false);
  assert.equal(nda.declaredBodyTooLarge(String(nda.NDA_MAX_BYTES + nda.NDA_MULTIPART_OVERHEAD)), false);
  assert.equal(nda.declaredBodyTooLarge(String(nda.NDA_MAX_BYTES + nda.NDA_MULTIPART_OVERHEAD + 1)), true);
  assert.equal(nda.pdfMagicOffset(Buffer.from('%PDF-')), 0);
  assert.equal(nda.acceptedPdfType('application/pdf', 'notes.txt'), true);
  assert.equal(nda.acceptedPdfType('application/octet-stream', 'notes.exe'), false);
});

test('the worker, the redirects, and the bucket config keep the archive private', async () => {
  const worker = await readFile('server/buildometer/worker.ts', 'utf8');
  const handler = await readFile('server/nda/nda.ts', 'utf8');
  const wrangler = await readFile('wrangler.jsonc', 'utf8');
  const redirects = await readFile('public/_redirects', 'utf8');
  assert.match(worker, /ndaAliasRedirect/);
  assert.match(worker, /handleNda/);
  assert.equal(handler.includes('.delete('), false);
  assert.match(wrangler, /djamespoer-nda/);
  assert.match(wrangler, /NDA_LIMITER/);
  assert.match(wrangler, /NDA_EMAIL/);
  assert.doesNotMatch(wrangler, /expiration|deleteObjects/i);
  assert.match(redirects, /\/NDA\s+\/nda\s+301/);
  assert.match(redirects, /\/non-disclosure-agreement\s+\/nda\s+301/);
});
