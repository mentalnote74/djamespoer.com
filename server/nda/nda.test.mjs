// Signed-NDA intake: PDF magic bytes, Turnstile, private storage, retention, and owner-only hold.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

await mkdir('tmp/unit', { recursive: true });
await build({
  entryPoints: ['server/nda/nda.ts'],
  outfile: 'tmp/unit/nda.mjs',
  bundle: true,
  format: 'esm',
  platform: 'node',
  logLevel: 'error',
});
const { handleNda, ndaAliasRedirect, NDA_TEMPLATE_SHA256, retainUntilDate } = await import(
  '../../tmp/unit/nda.mjs'
);

const origin = 'https://djamespoer.com';
const NOW = new Date(Date.UTC(2026, 11, 14, 15, 0, 0));
const ID = '11111111-1111-4111-8111-111111111111';
const schema = await readFile('server/auth/migrations/0001_accounts.sql', 'utf8');

function d1() {
  const db = new DatabaseSync(':memory:');
  db.exec(schema);
  const statement = (sql, values = []) => ({
    bind: (...next) => statement(sql, next),
    first: async () => db.prepare(sql).get(...values) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...values) }),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...values).changes) } }),
  });
  return { raw: db, prepare: (sql) => statement(sql), batch: async (list) => list.map((s) => s.run()) };
}

async function sha256(value) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
  return [...digest].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function memoryBucket() {
  const objects = new Map();
  const writes = [];
  return {
    writes,
    objects,
    async put(key, value, options) {
      writes.push(key);
      const bytes = typeof value === 'string' ? new TextEncoder().encode(value) : new Uint8Array(value);
      objects.set(key, { bytes: Uint8Array.from(bytes), options });
    },
    async get(key) {
      const stored = objects.get(key);
      if (!stored) return null;
      return {
        size: stored.bytes.byteLength,
        customMetadata: stored.options?.customMetadata,
        text: async () => new TextDecoder().decode(stored.bytes),
        arrayBuffer: async () =>
          stored.bytes.buffer.slice(stored.bytes.byteOffset, stored.bytes.byteOffset + stored.bytes.byteLength),
      };
    },
    async list({ prefix = '' }) {
      const keys = [...objects.keys()].filter((key) => key.startsWith(prefix)).sort();
      return { objects: keys.map((key) => ({ key })), truncated: false };
    },
  };
}

function setup(overrides = {}) {
  const mail = [];
  const verified = [];
  const bucket = memoryBucket();
  const db = d1();
  const env = {
    ACCOUNTS: db,
    NDA_BUCKET: bucket,
    NDA_LIMITER: { limit: async () => ({ success: true }) },
    NDA_EMAIL: { send: async (message) => void mail.push(message) },
    NDA_EMAIL_TO: 'owner@example.test',
    TURNSTILE_SECRET: 'test-secret',
    TURNSTILE_SITEKEY: 'test-sitekey',
    ...overrides.env,
  };
  const deps = {
    now: () => NOW,
    randomId: () => ID,
    country: () => 'US',
    verifyTurnstile: async (_env, token, ip, hostname) => {
      verified.push({ token, ip, hostname });
      return token === 'good-token';
    },
    ...overrides.deps,
  };
  return { mail, verified, bucket, db, env, deps };
}

const pdf = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n');

function uploadRequest({
  file = pdf,
  type = 'application/pdf',
  fields = {},
  origin: requestOrigin = origin,
  token = 'good-token',
} = {}) {
  const body = new FormData();
  body.set('signerName', fields.signerName ?? ' Ada  Lovelace ');
  body.set('signerEmail', fields.signerEmail ?? 'Ada@Example.test');
  body.set('company', fields.company ?? 'Analytical Engines');
  body.set('consent', fields.consent ?? 'yes');
  body.set('cf-turnstile-response', token);
  body.set('file', new File([file], 'signed.pdf', { type }));
  for (const [key, value] of Object.entries(fields)) if (!(key in body)) body.set(key, value);
  return new Request(origin + '/api/nda', { method: 'POST', headers: { Origin: requestOrigin }, body });
}

async function seed(db, role, token) {
  const now = NOW.getTime();
  db.raw
    .prepare('INSERT INTO users (id, email, display_name, role, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(role, role + '@example.test', role, role, now);
  db.raw
    .prepare(
      'INSERT INTO sessions (token_hash, user_id, created_at, expires_at, last_seen_at) VALUES (?, ?, ?, ?, ?)',
    )
    .run(await sha256(token), role, now, now + 86_400_000, now);
}

test('the published PDF hash matches the template version recorded on each upload', async () => {
  const file = await readFile('public/assets/nda/djamespoer-mutual-nda.pdf');
  assert.equal(createHash('sha256').update(file).digest('hex'), NDA_TEMPLATE_SHA256);
  assert.equal(file.subarray(0, 5).toString(), '%PDF-');
  assert.equal(retainUntilDate(new Date(Date.UTC(2024, 1, 29))), '2035-03-01');
});

test('stores the PDF unchanged, hashes it, and tells James', async () => {
  const t = setup();
  const response = await handleNda(uploadRequest(), t.env, t.deps);
  assert.equal(response.status, 200);
  const receipt = await response.json();
  const expected = createHash('sha256').update(pdf).digest('hex');
  assert.deepEqual(receipt, {
    sha256: expected,
    uploadedAt: '2026-12-14T15:00:00.000Z',
    retainUntil: '2037-12-14',
  });
  assert.equal(receipt.id, undefined);
  const stored = t.bucket.objects.get(`signed/${ID}.pdf`);
  assert.deepEqual(stored.bytes, pdf);
  assert.equal(stored.options.customMetadata.sha256, expected);
  const record = JSON.parse(new TextDecoder().decode(t.bucket.objects.get(`records/${ID}.json`).bytes));
  assert.equal(record.signerName, 'Ada Lovelace');
  assert.equal(record.signerEmail, 'ada@example.test');
  assert.equal(record.company, 'Analytical Engines');
  assert.equal(record.country, 'US');
  assert.equal(record.templateVersion, '2026-12-14');
  assert.equal(record.templateSha256, NDA_TEMPLATE_SHA256);
  assert.equal(record.retainUntil, '2037-12-14');
  assert.equal(record.legalHold, false);
  assert.equal(record.notified, true);
  assert.equal(t.mail.length, 1);
  assert.match(t.mail[0].text, /Ada Lovelace/);
  assert.match(t.mail[0].text, new RegExp(expected));
  assert.doesNotMatch(t.mail[0].text, /r2\.dev|r2\.cloudflarestorage/);
  assert.equal(t.verified[0].hostname, 'djamespoer.com');
  assert.equal(t.bucket.writes.filter((key) => key.endsWith('.pdf')).length, 1);
});

test('uses the existing tip mailer when no NDA destination is set', async () => {
  const mail = [];
  const t = setup({
    env: {
      NDA_EMAIL: undefined,
      NDA_EMAIL_TO: undefined,
      TIP_EMAIL: { send: async (message) => void mail.push(message) },
      TIP_EMAIL_TO: 'james@example.test',
    },
  });
  assert.equal((await handleNda(uploadRequest(), t.env, t.deps)).status, 200);
  assert.equal(mail[0].to, 'james@example.test');
  assert.equal(mail[0].from, 'nda@djamespoer.com');
});

test('keeps the file when email is not configured', async () => {
  const t = setup({ env: { NDA_EMAIL: undefined, NDA_EMAIL_TO: undefined, TIP_EMAIL: undefined, TIP_EMAIL_TO: undefined } });
  assert.equal((await handleNda(uploadRequest(), t.env, t.deps)).status, 200);
  const record = JSON.parse(new TextDecoder().decode(t.bucket.objects.get(`records/${ID}.json`).bytes));
  assert.equal(record.notified, false);
  assert.equal(t.bucket.objects.has(`signed/${ID}.pdf`), true);
});

test('rejects anything that is not a PDF before storing it', async () => {
  const cases = [
    { file: new TextEncoder().encode('<html>%PDF-1.7</html>'), type: 'application/pdf' },
    { file: new TextEncoder().encode('PK\u0003\u0004%PDF-'), type: 'application/pdf' },
    { file: pdf, type: 'application/zip' },
    { file: new TextEncoder().encode('%PDF'), type: 'application/pdf' },
  ];
  for (const item of cases) {
    const t = setup();
    const response = await handleNda(uploadRequest(item), t.env, t.deps);
    assert.notEqual(response.status, 200);
    assert.equal(t.bucket.objects.size, 0);
  }
  const spaced = setup();
  const ok = await handleNda(uploadRequest({ file: new TextEncoder().encode('\n%PDF-1.7\n') }), spaced.env, spaced.deps);
  assert.equal(ok.status, 200);
});

test('rejects a missing consent, a bad email, a failed check, and a cross-site post', async () => {
  for (const request of [
    uploadRequest({ fields: { consent: '' } }),
    uploadRequest({ fields: { signerEmail: 'not-an-email' } }),
    uploadRequest({ token: 'bad-token' }),
    uploadRequest({ origin: 'https://evil.example' }),
  ]) {
    const t = setup();
    const response = await handleNda(request, t.env, t.deps);
    assert.notEqual(response.status, 200);
    assert.equal(t.bucket.objects.size, 0);
  }
});

test('rate limit and missing configuration store nothing', async () => {
  const limited = setup({ env: { NDA_LIMITER: { limit: async () => ({ success: false }) } } });
  assert.equal((await handleNda(uploadRequest(), limited.env, limited.deps)).status, 429);
  assert.equal(limited.bucket.objects.size, 0);
  const bare = setup({ env: { TURNSTILE_SECRET: undefined } });
  assert.equal((await handleNda(uploadRequest(), bare.env, bare.deps)).status, 503);
  assert.equal(bare.verified.length, 0);
  assert.equal(bare.bucket.objects.size, 0);
});

test('rejects a PDF over 10 MB', async () => {
  const big = new Uint8Array(10 * 1024 * 1024 + 1);
  big.set(pdf);
  const t = setup();
  const response = await handleNda(uploadRequest({ file: big }), t.env, t.deps);
  assert.equal(response.status, 413);
  assert.equal(t.bucket.objects.size, 0);
});

test('an owner can list, hold, and download; a member cannot; the PDF is not rewritten', async () => {
  const t = setup();
  await handleNda(uploadRequest(), t.env, t.deps);
  await seed(t.db, 'owner', 'owner-token');
  await seed(t.db, 'member', 'member-token');
  const owner = { cookie: '__Host-djp_session=owner-token' };
  const member = { cookie: '__Host-djp_session=member-token' };
  const list = await handleNda(
    new Request(origin + '/api/nda/records', { headers: owner }),
    t.env,
    t.deps,
  );
  assert.equal(list.status, 200);
  const body = await list.json();
  assert.equal(body.records.length, 1);
  assert.equal(body.records[0].signerEmail, 'ada@example.test');
  assert.equal(
    (await handleNda(new Request(origin + '/api/nda/records', { headers: member }), t.env, t.deps)).status,
    403,
  );
  assert.equal((await handleNda(new Request(origin + '/api/nda/records'), t.env, t.deps)).status, 401);

  const pdfWrites = () => t.bucket.writes.filter((key) => key.endsWith('.pdf')).length;
  assert.equal(pdfWrites(), 1);
  const hold = await handleNda(
    new Request(origin + `/api/nda/records/${ID}/hold`, {
      method: 'POST',
      headers: { ...owner, Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ hold: true }),
    }),
    t.env,
    t.deps,
  );
  assert.equal(hold.status, 200);
  assert.equal((await hold.json()).legalHold, true);
  assert.equal(pdfWrites(), 1);
  const held = JSON.parse(new TextDecoder().decode(t.bucket.objects.get(`records/${ID}.json`).bytes));
  assert.equal(held.legalHold, true);
  assert.equal(held.legalHoldAt, NOW.toISOString());
  assert.deepEqual(t.bucket.objects.get(`signed/${ID}.pdf`).bytes, pdf);

  const file = await handleNda(
    new Request(origin + `/api/nda/records/${ID}/file`, { headers: owner }),
    t.env,
    t.deps,
  );
  assert.equal(file.status, 200);
  assert.match(file.headers.get('content-disposition'), /attachment/);
  assert.equal(file.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual(new Uint8Array(await file.arrayBuffer()), pdf);
  assert.equal(
    (await handleNda(new Request(origin + `/api/nda/records/${ID}/file`, { headers: member }), t.env, t.deps)).status,
    403,
  );

  held.sha256 = '0'.repeat(64);
  t.bucket.objects.get(`records/${ID}.json`).bytes = new TextEncoder().encode(JSON.stringify(held));
  assert.equal(
    (await handleNda(new Request(origin + `/api/nda/records/${ID}/file`, { headers: owner }), t.env, t.deps)).status,
    503,
  );
});

test('config is public and carries no secret', async () => {
  const t = setup();
  const response = await handleNda(new Request(origin + '/api/nda/config'), t.env, t.deps);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    sitekey: 'test-sitekey',
    templateVersion: '2026-12-14',
    maxBytes: 10 * 1024 * 1024,
  });
  assert.equal((await handleNda(new Request(origin + '/api/nda?x=1'), t.env, t.deps)).status, 400);
});

test('alias paths permanently redirect to /nda and the canonical path does not', () => {
  for (const path of ['/NDA', '/NDA/', '/non-disclosure-agreement', '/Non-Disclosure-Agreement/']) {
    const response = ndaAliasRedirect(new URL(path, origin));
    assert.equal(response.status, 301);
    assert.equal(response.headers.get('Location'), '/nda');
  }
  assert.equal(ndaAliasRedirect(new URL('/nda', origin)), null);
  assert.equal(ndaAliasRedirect(new URL('/engineering', origin)), null);
});
