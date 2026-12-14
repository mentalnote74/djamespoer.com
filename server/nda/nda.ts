// Signed mutual NDAs. The PDF is stored unchanged in a private R2 bucket. A sidecar JSON
// record holds the signer, the hash, the template version, and the retention date. Nothing
// in this file deletes an object. retainUntil is a review floor, not an expiry.
import { authorize, sameOriginJson, type AuthEnv } from '../auth/auth';
import { cleanLabel, normalEmail } from '../../src/app/features/auth/auth-contract';
import {
  NDA_COMPANY_MAX,
  NDA_MAX_BODY_BYTES,
  NDA_MAX_BYTES,
  NDA_NAME_MAX,
  NDA_TEMPLATE_SHA256,
  NDA_TEMPLATE_VERSION,
  NDA_TURNSTILE_ACTION,
  isNdaRecord,
  pdfMagicAt,
  retainUntilDate,
  type NdaErrorCode,
  type NdaRecord,
} from '../../src/app/features/nda/nda-contract';

export { NDA_TEMPLATE_SHA256, retainUntilDate };

const HOSTS = new Set(['djamespoer.com', 'www.djamespoer.com', 'localhost', '127.0.0.1']);
const RECORD_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const DEFAULT_SENDER = 'nda@djamespoer.com';

export interface NdaStoredObject {
  text(): Promise<string>;
  arrayBuffer(): Promise<ArrayBuffer>;
  size: number;
  customMetadata?: Record<string, string>;
}
/** The slice of R2 this feature uses. There is no delete. */
export interface NdaBucket {
  put(
    key: string,
    value: Uint8Array | string,
    options?: {
      httpMetadata?: { contentType?: string };
      customMetadata?: Record<string, string>;
    },
  ): Promise<unknown>;
  get(key: string): Promise<NdaStoredObject | null>;
  list(options: { prefix?: string; cursor?: string }): Promise<{
    objects: { key: string }[];
    truncated: boolean;
    cursor?: string;
  }>;
}
export interface NdaMailer {
  send(message: { from: string; to: string; subject: string; text: string }): Promise<unknown>;
}
export interface NdaEnv extends AuthEnv {
  /** Private bucket `djamespoer-nda`. No public URL and no lifecycle deletion rule. */
  NDA_BUCKET?: NdaBucket;
  NDA_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> };
  NDA_EMAIL?: NdaMailer;
  /** Worker secret. Falls back to the existing tip destination when unset. */
  NDA_EMAIL_TO?: string;
  NDA_EMAIL_FROM?: string;
  /** Worker secret from the Turnstile widget. Never a sitekey. */
  TURNSTILE_SECRET?: string;
  /** Same secret under the name already stored on the Worker. */
  TURNSTILE_SECRET_KEY?: string;
  /** Public sitekey. Empty until the widget exists. */
  TURNSTILE_SITEKEY?: string;
  /** Existing coffee-tip mailer, used when NDA_EMAIL is not configured. */
  TIP_EMAIL?: NdaMailer;
  TIP_EMAIL_TO?: string;
}

export interface NdaDeps {
  now(): Date;
  randomId(): string;
  country(request: Request): string | null;
  verifyTurnstile(
    env: NdaEnv,
    token: string,
    remoteIp: string | null,
    hostname: string,
  ): Promise<boolean>;
}

const defaultDeps: NdaDeps = {
  now: () => new Date(),
  randomId: () => crypto.randomUUID(),
  country: requestCountry,
  verifyTurnstile,
};

function log(outcome: string, id?: string): void {
  console.log(JSON.stringify({ operation: 'nda', outcome, ...(id ? { id } : {}) }));
}
function json(body: unknown, status = 200, extra?: HeadersInit): Response {
  const headers = new Headers(extra);
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Robots-Tag', 'noindex, nofollow');
  return Response.json(body, { status, headers });
}
function fail(error: NdaErrorCode, status: number): Response {
  return json({ error }, status);
}
function allowedHost(hostname: string): string | null {
  return HOSTS.has(hostname) ? hostname : null;
}

/** Cloudflare's country code. XX means unknown and is not stored. The IP itself is never stored. */
export function requestCountry(request: Request): string | null {
  const country = (request as Request & { cf?: { country?: unknown } }).cf?.country;
  if (typeof country !== 'string' || !/^[A-Z]{2}$/.test(country) || country === 'XX') return null;
  return country;
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...digest].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Canonical siteverify. Fail closed on any network, shape, action, or hostname miss. */
export async function verifyTurnstile(
  env: NdaEnv,
  token: string,
  remoteIp: string | null,
  hostname: string,
): Promise<boolean> {
  const secret = env.TURNSTILE_SECRET || env.TURNSTILE_SECRET_KEY;
  if (!secret || token.length === 0 || token.length > 2048) return false;
  let result: { success?: unknown; action?: unknown; hostname?: unknown };
  try {
    const body = new URLSearchParams({ secret, response: token });
    if (remoteIp) body.set('remoteip', remoteIp);
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return false;
    result = (await response.json()) as { success?: unknown; action?: unknown; hostname?: unknown };
  } catch {
    return false;
  }
  return (
    result.success === true &&
    result.action === NDA_TURNSTILE_ACTION &&
    result.hostname === hostname
  );
}

function emailText(record: NdaRecord): string {
  return [
    'A signed mutual NDA was uploaded on djamespoer.com.',
    '',
    `Name: ${record.signerName}`,
    `Email: ${record.signerEmail}`,
    `Company: ${record.company ?? '(none)'}`,
    `Uploaded: ${record.uploadedAt}`,
    `Country: ${record.country ?? '(unknown)'}`,
    `Template: ${record.templateVersion}`,
    `SHA-256: ${record.sha256}`,
    `Retain until: ${record.retainUntil}`,
    `Record: ${record.id}`,
    '',
    'The PDF is in the private djamespoer-nda bucket.',
    'Review it at https://djamespoer.com/nda/received after signing in.',
    'Nothing is deleted on a schedule. Place a legal hold on that page if a dispute is pending.',
  ].join('\n');
}

async function readRecord(bucket: NdaBucket, id: string): Promise<NdaRecord | null> {
  const stored = await bucket.get(recordKey(id));
  if (!stored) return null;
  try {
    const parsed: unknown = JSON.parse(await stored.text());
    return isNdaRecord(parsed) && parsed.id === id ? parsed : null;
  } catch {
    return null;
  }
}
function recordKey(id: string): string {
  return `records/${id}.json`;
}
function fileKey(id: string): string {
  return `signed/${id}.pdf`;
}

async function requireOwner(request: Request, env: NdaEnv, deps: NdaDeps) {
  const session = await authorize(request, env, 'owner', { now: () => deps.now().getTime() });
  if (session instanceof Response) return session;
  return session;
}

function config(env: NdaEnv): Response {
  return json({
    sitekey: env.TURNSTILE_SITEKEY ?? '',
    templateVersion: NDA_TEMPLATE_VERSION,
    maxBytes: NDA_MAX_BYTES,
  });
}

async function upload(request: Request, env: NdaEnv, deps: NdaDeps): Promise<Response> {
  const url = new URL(request.url);
  const host = allowedHost(url.hostname);
  if (
    !host ||
    request.headers.get('Origin') !== url.origin ||
    !(request.headers.get('Content-Type') ?? '').toLowerCase().startsWith('multipart/form-data')
  )
    return fail('invalid_request', 403);
  if (!env.NDA_BUCKET || !(env.TURNSTILE_SECRET || env.TURNSTILE_SECRET_KEY) || !env.NDA_LIMITER) {
    log('unconfigured');
    return fail('unavailable', 503);
  }
  const declared = request.headers.get('Content-Length');
  if (declared !== null && Number(declared) > NDA_MAX_BODY_BYTES) return fail('too_large', 413);
  const ip = request.headers.get('CF-Connecting-IP');
  let allowed = false;
  try {
    allowed = (await env.NDA_LIMITER.limit({ key: 'nda:' + (ip ?? 'unknown') })).success;
  } catch {
    log('limiter_failed');
    return fail('unavailable', 503);
  }
  if (!allowed) {
    log('rate_limited');
    return fail('rate_limited', 429);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail('invalid_request', 400);
  }
  const signerName = cleanLabel(form.get('signerName'), NDA_NAME_MAX);
  if (!signerName) return fail('invalid_name', 400);
  const signerEmail = normalEmail(form.get('signerEmail'));
  if (!signerEmail) return fail('invalid_email', 400);
  const companyField = form.get('company');
  let company: string | null = null;
  if (typeof companyField === 'string' && companyField.trim()) {
    company = cleanLabel(companyField, NDA_COMPANY_MAX);
    if (!company) return fail('invalid_company', 400);
  }
  if (form.get('consent') !== 'yes') return fail('consent_required', 400);

  const file = form.get('file');
  if (!(file instanceof Blob)) return fail('invalid_pdf', 400);
  if (file.type !== 'application/pdf') return fail('invalid_pdf', 415);
  if (file.size > NDA_MAX_BYTES) return fail('too_large', 413);
  if (file.size < 5) return fail('invalid_pdf', 400);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!pdfMagicAt(bytes)) return fail('invalid_pdf', 400);

  const token = form.get('cf-turnstile-response');
  if (typeof token !== 'string' || !(await deps.verifyTurnstile(env, token, ip, host))) {
    log('verification_failed');
    return fail('verification_failed', 403);
  }

  const id = deps.randomId();
  if (!RECORD_ID.test(id)) {
    log('bad_id');
    return fail('unavailable', 503);
  }
  const now = deps.now();
  const sha256 = await sha256Hex(bytes);
  const record: NdaRecord = {
    schemaVersion: 1,
    id,
    signerName,
    signerEmail,
    company,
    uploadedAt: now.toISOString(),
    country: deps.country(request),
    templateVersion: NDA_TEMPLATE_VERSION,
    templateSha256: NDA_TEMPLATE_SHA256,
    sha256,
    retainUntil: retainUntilDate(now),
    legalHold: false,
    legalHoldAt: null,
    legalHoldReleasedAt: null,
    bytes: bytes.byteLength,
    notified: false,
  };

  const bucket = env.NDA_BUCKET;
  try {
    await bucket.put(fileKey(id), bytes, {
      httpMetadata: { contentType: 'application/pdf' },
      customMetadata: { sha256, templateVersion: NDA_TEMPLATE_VERSION },
    });
  } catch {
    log('object_failed', id);
    return fail('unavailable', 503);
  }

  const mailer = env.NDA_EMAIL ?? env.TIP_EMAIL;
  const to = env.NDA_EMAIL_TO || env.TIP_EMAIL_TO;
  if (mailer && to) {
    try {
      await mailer.send({
        from: env.NDA_EMAIL_FROM || DEFAULT_SENDER,
        to,
        subject: 'Signed NDA uploaded',
        text: emailText(record),
      });
      record.notified = true;
      log('notified', id);
    } catch {
      log('notify_failed', id);
    }
  } else log('email_unconfigured', id);

  try {
    await bucket.put(recordKey(id), JSON.stringify(record, null, 2), {
      httpMetadata: { contentType: 'application/json' },
    });
  } catch {
    log('record_failed', id);
    return fail('unavailable', 503);
  }
  log('stored', id);
  return json({ sha256: record.sha256, uploadedAt: record.uploadedAt, retainUntil: record.retainUntil });
}

async function listRecords(request: Request, env: NdaEnv, deps: NdaDeps): Promise<Response> {
  const session = await requireOwner(request, env, deps);
  if (session instanceof Response) return session;
  if (!env.NDA_BUCKET) return fail('unavailable', 503);
  const records: NdaRecord[] = [];
  let cursor: string | undefined;
  try {
    do {
      const page = await env.NDA_BUCKET.list({ prefix: 'records/', cursor });
      for (const object of page.objects) {
        const id = /^records\/([0-9a-f-]{36})\.json$/.exec(object.key)?.[1];
        if (!id) continue;
        const record = await readRecord(env.NDA_BUCKET, id);
        if (record) records.push(record);
      }
      cursor = page.truncated && page.cursor ? page.cursor : undefined;
    } while (cursor);
  } catch {
    log('list_failed');
    return fail('unavailable', 503);
  }
  records.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
  const headers: HeadersInit = session.renewal ? { 'Set-Cookie': session.renewal } : {};
  return json({ records }, 200, headers);
}

async function setHold(request: Request, env: NdaEnv, deps: NdaDeps, id: string): Promise<Response> {
  if (!sameOriginJson(request)) return fail('invalid_request', 403);
  const session = await requireOwner(request, env, deps);
  if (session instanceof Response) return session;
  if (!env.NDA_BUCKET) return fail('unavailable', 503);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail('invalid_request', 400);
  }
  const hold = body && typeof body === 'object' ? (body as { hold?: unknown }).hold : undefined;
  if (typeof hold !== 'boolean') return fail('invalid_request', 400);
  const record = await readRecord(env.NDA_BUCKET, id);
  if (!record) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  const now = deps.now().toISOString();
  record.legalHold = hold;
  if (hold) {
    record.legalHoldAt = now;
    record.legalHoldReleasedAt = null;
  } else record.legalHoldReleasedAt = now;
  await env.NDA_BUCKET.put(recordKey(id), JSON.stringify(record, null, 2), {
    httpMetadata: { contentType: 'application/json' },
  });
  log(hold ? 'hold_placed' : 'hold_released', id);
  const headers: HeadersInit = session.renewal ? { 'Set-Cookie': session.renewal } : {};
  return json(
    { id, legalHold: record.legalHold, legalHoldAt: record.legalHoldAt, legalHoldReleasedAt: record.legalHoldReleasedAt },
    200,
    headers,
  );
}

async function download(request: Request, env: NdaEnv, deps: NdaDeps, id: string): Promise<Response> {
  const session = await requireOwner(request, env, deps);
  if (session instanceof Response) return session;
  if (!env.NDA_BUCKET) return fail('unavailable', 503);
  const record = await readRecord(env.NDA_BUCKET, id);
  const object = await env.NDA_BUCKET.get(fileKey(id));
  if (!record || !object) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  const bytes = new Uint8Array(await object.arrayBuffer());
  if ((await sha256Hex(bytes)) !== record.sha256) {
    log('integrity_failed', id);
    return fail('unavailable', 503);
  }
  const headers = new Headers({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="signed-nda-${id}.pdf"`,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex, nofollow',
  });
  if (session.renewal) headers.set('Set-Cookie', session.renewal);
  return new Response(bytes, { status: 200, headers });
}

export async function handleNda(
  request: Request,
  env: NdaEnv,
  deps: NdaDeps = defaultDeps,
): Promise<Response> {
  const url = new URL(request.url);
  if (url.search) return fail('invalid_request', 400);
  const path = url.pathname.replace(/\/$/, '') || '/';
  if (path === '/api/nda/config') {
    if (request.method !== 'GET')
      return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET' } });
    return config(env);
  }
  if (path === '/api/nda') {
    if (request.method !== 'POST')
      return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });
    return upload(request, env, deps);
  }
  if (path === '/api/nda/records') {
    if (request.method !== 'GET')
      return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET' } });
    return listRecords(request, env, deps);
  }
  const hold = /^\/api\/nda\/records\/([0-9a-f-]{36})\/hold$/.exec(path);
  if (hold) {
    if (request.method !== 'POST')
      return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });
    return setHold(request, env, deps, hold[1]);
  }
  const file = /^\/api\/nda\/records\/([0-9a-f-]{36})\/file$/.exec(path);
  if (file) {
    if (request.method !== 'GET')
      return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET' } });
    return download(request, env, deps, file[1]);
  }
  return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
}

/** Canonical path is /nda. These spellings permanently redirect there. */
const NDA_ALIAS = new Set(['/nda', '/non-disclosure-agreement']);

export function ndaAliasRedirect(url: URL): Response | null {
  const path = url.pathname.replace(/\/+$/, '') || '/';
  if (path === '/nda') return null;
  if (!NDA_ALIAS.has(path.toLowerCase())) return null;
  return new Response(null, {
    status: 301,
    headers: {
      Location: '/nda',
      'Cache-Control': 'public, max-age=31536000',
    },
  });
}
