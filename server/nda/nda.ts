// Signed mutual NDAs. The PDF is stored unchanged in a private R2 bucket.
// A JSON record sits beside it. Nothing in this module deletes either object.
// James reads them in the Cloudflare dashboard. There is no public URL and no
// admin page: the site's accounts are for visitors, not for this archive.
import {
  NDA_COMPANY_MAX,
  NDA_MAX_BYTES,
  NDA_NAME_MAX,
  NDA_TEMPLATE_VERSION,
  acceptedPdfType,
  cleanCompany,
  cleanEmail,
  cleanLine,
  declaredBodyTooLarge,
  earliestRetainUntil,
  pdfMagicOffset,
  sha256Hex,
  type NdaErrorCode,
  type NdaReceipt,
  type NdaRecord,
} from '../../src/app/features/nda/nda-contract';

export {
  NDA_MAX_BYTES,
  NDA_MULTIPART_OVERHEAD,
  NDA_TEMPLATE_VERSION,
  acceptedPdfType,
  declaredBodyTooLarge,
  earliestRetainUntil,
  pdfMagicOffset,
  retentionReviewWindowOpen,
} from '../../src/app/features/nda/nda-contract';

export interface NdaBucket {
  put(
    key: string,
    value: ArrayBuffer | ArrayBufferView | string,
    options?: {
      httpMetadata?: { contentType?: string; contentDisposition?: string };
      customMetadata?: Record<string, string>;
    },
  ): Promise<unknown>;
}

export interface NdaMailer {
  send(message: { from: string; to: string; subject: string; text: string }): Promise<unknown>;
}

export interface NdaEnv {
  /** Private bucket `djamespoer-nda`. No public hostname and no expiration rule. */
  NDA_FILES?: NdaBucket;
  /** About 5 uploads a minute for each visitor IP. */
  NDA_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> };
  /** Worker secret. Uploads are refused while this is unset. */
  TURNSTILE_SECRET_KEY?: string;
  /** Public Turnstile site key. GET /api/nda returns it to the page. */
  TURNSTILE_SITE_KEY?: string;
  /** Preferred mail binding. Falls back to the coffee-tip mailer, which already writes to James. */
  NDA_EMAIL?: NdaMailer;
  NDA_EMAIL_TO?: string;
  NDA_EMAIL_FROM?: string;
  TIP_EMAIL?: NdaMailer;
  TIP_EMAIL_TO?: string;
  TIP_EMAIL_FROM?: string;
}

export interface NdaDeps {
  now(): Date;
  fetch: typeof fetch;
  randomId(): string;
}

const defaultDeps: NdaDeps = {
  now: () => new Date(),
  fetch,
  randomId: () => crypto.randomUUID(),
};

const JSON_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

/** Canonical path is /nda. These spellings permanently redirect there. */
const ALIAS_PATHS = new Set(['/nda', '/non-disclosure-agreement']);

export function ndaAliasRedirect(url: URL): Response | null {
  const path = url.pathname.replace(/\/+$/, '') || '/';
  if (path === '/nda') return null;
  if (!ALIAS_PATHS.has(path.toLowerCase())) return null;
  return new Response(null, {
    status: 301,
    headers: {
      Location: '/nda',
      'Cache-Control': 'public, max-age=31536000',
    },
  });
}

function failure(error: NdaErrorCode, status: number): Response {
  return Response.json({ error }, { status, headers: JSON_HEADERS });
}

function clientIp(request: Request): string | null {
  const ip = request.headers.get('CF-Connecting-IP');
  return ip && ip.trim() ? ip.trim() : null;
}

function safeId(id: string): string {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
    ? id.toLowerCase()
    : crypto.randomUUID();
}

async function turnstilePasses(
  secret: string,
  token: string,
  ip: string | null,
  fetcher: typeof fetch,
): Promise<boolean> {
  const body = new URLSearchParams({ secret, response: token });
  if (ip) body.set('remoteip', ip);
  try {
    const response = await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body,
    });
    if (!response.ok) return false;
    const payload = (await response.json()) as { success?: unknown };
    return payload.success === true;
  } catch {
    return false;
  }
}

function ndaNotice(record: NdaRecord): { subject: string; text: string } {
  return {
    subject: `Signed NDA: ${record.signer.name}`,
    text: [
      'A signed mutual NDA was uploaded on djamespoer.com.',
      '',
      `Name: ${record.signer.name}`,
      `Email: ${record.signer.email}`,
      `Company: ${record.signer.company ?? '(none)'}`,
      `Uploaded: ${record.uploadedAt}`,
      `Template: ${record.templateVersion}`,
      `SHA-256: ${record.sha256}`,
      `Bytes: ${record.byteLength}`,
      `Legal hold: ${record.legalHold ? 'on' : 'off'}`,
      '',
      'The PDF is in the private R2 bucket djamespoer-nda. It is not attached.',
      'Nothing deletes it automatically. retainUntil is the earliest review date.',
      'To place a legal hold, set legalHold to true in the JSON record and leave the PDF unchanged.',
      `Record: ${record.objectKey.replace(/^signed\//, 'records/').replace(/\.pdf$/, '.json')}`,
    ].join('\n'),
  };
}

async function notifyJames(
  env: NdaEnv,
  record: NdaRecord,
): Promise<'sent' | 'failed' | 'unconfigured'> {
  const mail = env.NDA_EMAIL ?? env.TIP_EMAIL;
  const to = env.NDA_EMAIL_TO || env.TIP_EMAIL_TO;
  if (!mail || !to) return 'unconfigured';
  try {
    await mail.send({
      from: env.NDA_EMAIL_FROM || env.TIP_EMAIL_FROM || 'nda@djamespoer.com',
      to,
      ...ndaNotice(record),
    });
    return 'sent';
  } catch {
    return 'failed';
  }
}

/**
 * GET /api/nda returns the public Turnstile site key.
 * POST /api/nda stores one signed PDF and its record.
 */
export async function handleNda(
  request: Request,
  env: NdaEnv,
  deps: NdaDeps = defaultDeps,
): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname !== '/api/nda' && url.pathname !== '/api/nda/') {
    return new Response('Not found', { status: 404, headers: JSON_HEADERS });
  }
  if (request.method === 'GET' || request.method === 'HEAD') {
    const config = {
      templateVersion: NDA_TEMPLATE_VERSION,
      maxBytes: NDA_MAX_BYTES,
      siteKey: env.TURNSTILE_SITE_KEY || null,
    };
    return new Response(request.method === 'HEAD' ? null : JSON.stringify(config), {
      headers: { ...JSON_HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
    });
  }
  if (request.method !== 'POST') {
    return new Response('Method not allowed', {
      status: 405,
      headers: { ...JSON_HEADERS, Allow: 'GET, HEAD, POST' },
    });
  }
  if (url.search) return failure('invalid_request', 400);
  if (request.headers.get('Origin') !== url.origin) return failure('invalid_request', 403);
  if (!env.NDA_LIMITER) return failure('unavailable', 503);
  const ip = clientIp(request);
  if (!(await env.NDA_LIMITER.limit({ key: 'nda:' + (ip ?? 'unknown') })).success) {
    return failure('rate_limited', 429);
  }
  if (declaredBodyTooLarge(request.headers.get('content-length'))) return failure('too_large', 413);
  const contentType = request.headers.get('Content-Type') ?? '';
  if (!contentType.toLowerCase().startsWith('multipart/form-data')) {
    return failure('invalid_request', 415);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return failure('invalid_request', 400);
  }

  const name = cleanLine(form.get('name'), NDA_NAME_MAX);
  if (!name) return failure('invalid_name', 400);
  const email = cleanEmail(form.get('email'));
  if (!email) return failure('invalid_email', 400);
  const company = cleanCompany(form.get('company'));
  if (company === 'invalid') return failure('invalid_company', 400);
  if (form.get('consent') !== 'yes') return failure('consent_required', 400);

  const file = form.get('file');
  if (!(file instanceof File)) return failure('invalid_file', 400);
  if (file.size <= 0 || file.size > NDA_MAX_BYTES) {
    return failure(
      file.size > NDA_MAX_BYTES ? 'too_large' : 'invalid_file',
      file.size > NDA_MAX_BYTES ? 413 : 400,
    );
  }
  if (!acceptedPdfType(file.type, file.name)) return failure('invalid_file', 415);

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.byteLength !== file.size || pdfMagicOffset(bytes) < 0)
    return failure('invalid_file', 415);

  if (!env.NDA_FILES || !env.TURNSTILE_SECRET_KEY) return failure('unavailable', 503);
  const token = form.get('turnstile');
  if (typeof token !== 'string' || !token.trim()) return failure('turnstile_failed', 400);
  if (!(await turnstilePasses(env.TURNSTILE_SECRET_KEY, token.trim(), ip, deps.fetch))) {
    return failure('turnstile_failed', 400);
  }

  const uploadedAtDate = deps.now();
  const uploadedAt = uploadedAtDate.toISOString();
  const retainUntil = earliestRetainUntil(uploadedAtDate);
  const id = safeId(deps.randomId());
  const day = uploadedAt.slice(0, 10);
  const objectKey = `signed/${day}/${id}.pdf`;
  const recordKey = `records/${day}/${id}.json`;
  const sha256 = await sha256Hex(bytes);
  const record: NdaRecord = {
    schemaVersion: 1,
    id,
    templateVersion: NDA_TEMPLATE_VERSION,
    uploadedAt,
    retainUntil,
    retention: 'indefinite',
    legalHold: false,
    sha256,
    byteLength: bytes.byteLength,
    signer: { name, email, company },
    objectKey,
  };

  try {
    await env.NDA_FILES.put(objectKey, bytes, {
      httpMetadata: {
        contentType: 'application/pdf',
        contentDisposition: 'attachment; filename="signed-nda.pdf"',
      },
      customMetadata: {
        sha256,
        templateVersion: NDA_TEMPLATE_VERSION,
        uploadedAt,
        retainUntil,
        legalHold: 'false',
        recordKey,
      },
    });
  } catch {
    console.error(JSON.stringify({ operation: 'nda-upload', outcome: 'store_failed' }));
    return failure('unavailable', 503);
  }

  try {
    await env.NDA_FILES.put(recordKey, JSON.stringify(record, null, 2), {
      httpMetadata: { contentType: 'application/json; charset=utf-8' },
    });
  } catch {
    // The PDF is already stored, with the same facts in its custom metadata.
    console.error(JSON.stringify({ operation: 'nda-upload', outcome: 'record_failed', id }));
  }

  const notice = await notifyJames(env, record);
  console.log(JSON.stringify({ operation: 'nda-upload', outcome: notice, id }));

  const receipt: NdaReceipt = { sha256, uploadedAt, templateVersion: NDA_TEMPLATE_VERSION };
  return Response.json(receipt, { status: 201, headers: JSON_HEADERS });
}
