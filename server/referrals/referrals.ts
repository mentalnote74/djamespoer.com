// SCRUM-417: "Refer James". Anyone who knows a better fit, signed in or not, writes a note to
// the person they're referring James to, with their own name and email.
//
// Sending publishes a homepage record at the referral's opaque /c-… code with the note as the
// Me card's personal note and tells the owner. Only email delivery contacts the recipient. The
// row keeps a hash of the sender's connection (and session, when signed in) so misuse can be
// traced. Every word typed renders as escaped text. The owner can revoke a card.
import {
  authorize,
  brevoSend,
  currentSession,
  sameOriginJson,
  sha256,
  type AuthDatabase,
  type AuthEnv,
  type SignInEmail,
} from '../auth/auth';
import { PROFESSIONAL_NAME, SITE_ORIGIN } from '../../src/app/content/public-pages';
import { sourceLabel, publishedHomepageCampaigns } from '../../src/app/content/campaign-path';
import { parseApplicationHomepage } from '../../src/app/content/application-intro';
import { handleNetwork, networkOrigin } from './mynetwork';
import {
  cleanReferralText,
  invalidReferralField,
  referralSubtitlePrefix,
  type ReferralErrorType,
  type ReferralField,
  type ReferralStatus,
  type ReferralView,
} from '../../src/app/features/referrals/referrals-contract';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** Per connection: three referrals in ten minutes and ten a day. The signed-in owner isn't limited. */
export const BURST = { count: 3, window: 10 * MINUTE };
export const DAILY = { count: 10, window: DAY };
const BODY_LIMIT = 8 * 1024;
const OWNER_INBOX = 'djamespoer@djamespoer.com';
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Where referral cards are published: the same R2 bucket as employer cards. */
export interface ReferralBucket {
  head?(key: string): Promise<{ customMetadata?: Record<string,string> } | null>;
  put(key: string, value: string, options?: {
    httpMetadata?: { contentType?: string };
    onlyIf?: { etagDoesNotMatch: string };
  }): Promise<unknown>;
  delete(key: string): Promise<void>;
}

export type ReferralEnv = AuthEnv & { HOMEPAGE_APPLICATIONS?: ReferralBucket };

export interface ReferralDeps {
  now(): number;
  notify(env: AuthEnv, message: SignInEmail): Promise<void>;
  /** 16 lowercase hex characters for a new opaque code. */
  randomHex(): string;
}

const defaultDeps: ReferralDeps = {
  now: () => Date.now(),
  notify: brevoSend,
  randomHex: () =>
    Array.from(crypto.getRandomValues(new Uint8Array(8)), byte => byte.toString(16).padStart(2, '0')).join(''),
};

interface ReferralRow {
  id: string;
  code: string;
  user_id: string | null;
  referrer_name: string;
  referrer_email: string;
  ip_hash: string | null;
  source_code: string | null;
  recipient_name: string | null;
  recipient_email: string | null;
  session_hash?: string | null;
  role: string;
  company: string | null;
  note: string;
  status: ReferralStatus;
  created_at: number;
  emailed_at: number | null;
}

function json(body: unknown, status = 200, headers: HeadersInit = {}): Response {
  const response = Response.json(body, { status, headers });
  response.headers.set('Cache-Control', 'no-store');
  return response;
}

const failure = (error: ReferralErrorType, status: number, field?: ReferralField) =>
  json(field ? { error, field } : { error }, status);

function log(outcome: string): void {
  console.log(JSON.stringify({ event: 'referrals', outcome }));
}

async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  const text = await request.text();
  if (text.length > BODY_LIMIT) return null;
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function view(row: ReferralRow): ReferralView {
  return {
    id: row.id,
    code: row.code,
    recipientName: row.recipient_name,
    recipientEmail: row.recipient_email,
    role: row.role,
    company: row.company,
    note: row.note,
    status: row.status,
    createdAt: row.created_at,
    emailed: row.emailed_at !== null,
    referrer: row.referrer_name,
    referrerEmail: row.referrer_email,
  };
}

const forLine = (row: ReferralRow) => 'For: ' + row.role + (row.company ? ' at ' + row.company : '');

/** The homepage record a referral publishes: the note is the Me card's personal note. Exported for tests. */
export function referralRecord(row: ReferralRow, referrer: { name: string; email: string }) {
  const greeting = row.recipient_name ? ['Hi ' + row.recipient_name + ','] : [];
  // The heading names the sender and their verified sign-in email.
  const named = referralSubtitlePrefix + referrer.name + ' (' + referrer.email + ')';
  const subtitle = named.length <= 116 ? named : (referralSubtitlePrefix + referrer.email).slice(0, 116);
  return {
    code: row.code,
    fallback: row.source_code,
    intro: {
      title: PROFESSIONAL_NAME,
      subtitle,
      children: [...greeting, row.note, forLine(row)],
      actions: [
        { label: 'See the work', href: '/work/djamespoer', icon: 'arrow' },
        { label: 'Email me', href: 'mailto:' + OWNER_INBOX, icon: 'mail' },
      ],
    },
  };
}

async function create(
  request: Request,
  env: ReferralEnv & { ACCOUNTS: AuthDatabase },
  deps: ReferralDeps,
  waitUntil: (promise: Promise<unknown>) => void,
): Promise<Response> {
  const input = await readBody(request);
  if (!input) return failure('invalid_request', 400);

  const referrerName = cleanReferralText(input['referrerName']);
  const referrerEmail = cleanReferralText(input['referrerEmail'])?.toLowerCase() ?? null;
  const recipientName = cleanReferralText(input['recipientName']);
  const delivery = input['delivery'] === undefined ? 'email' : input['delivery'];
  if (delivery !== 'email' && delivery !== 'text' && delivery !== 'copy') return failure('invalid_request', 400);
  const recipientEmail = delivery === 'email'
    ? cleanReferralText(input['recipientEmail'])?.toLowerCase() ?? null
    : '';
  const role = cleanReferralText(input['role']);
  const company = cleanReferralText(input['company'] ?? '');
  const note = cleanReferralText(input['note']);
  if (referrerName === null || referrerEmail === null || recipientName === null || recipientEmail === null ||
      role === null || company === null || note === null)
    return failure('invalid_request', 400);
  const field = invalidReferralField({ delivery, referrerName, referrerEmail, recipientName, recipientEmail, role, company, note });
  if (field) return failure('invalid_field', 400, field);

  // Only a published card can be the base; anything else falls back to the default homepage.
  const source = typeof input['sourceCode'] === 'string' ? input['sourceCode'] : '';
  const sourceCode = publishedHomepageCampaigns.includes(source) ? source : null;

  const db = env.ACCOUNTS;
  const now = deps.now();
  const session = await currentSession(request, env, deps);
  const ipHash = await sha256(request.headers.get('CF-Connecting-IP') ?? 'unknown');
  if (session?.user.role !== 'owner') {
    for (const { count, window } of [BURST, DAILY]) {
      const recent = await db
        .prepare('SELECT COUNT(*) AS n FROM referrals WHERE ip_hash = ? AND created_at > ?')
        .bind(ipHash, now - window)
        .first<{ n: number }>();
      if ((recent?.n ?? 0) >= count) {
        log('rate_limited');
        return failure('rate_limited', 429);
      }
    }
  }

  const bucket = env.HOMEPAGE_APPLICATIONS;
  if (!bucket) return failure('unavailable', 503);

  const origin = await networkOrigin(db, source);
  const parent = await knownParent(db, source);
  const row: ReferralRow = {
    id: crypto.randomUUID(),
    code: 'c-' + deps.randomHex(),
    user_id: session?.user.id ?? null,
    referrer_name: referrerName,
    referrer_email: referrerEmail,
    ip_hash: ipHash,
    source_code: origin?.fallback ?? sourceCode,
    recipient_name: recipientName,
    recipient_email: recipientEmail || null,
    session_hash: session?.tokenHash ?? null,
    role,
    company: company || null,
    note,
    status: 'approved',
    created_at: now,
    emailed_at: null,
  };
  const record = referralRecord(row, { name: referrerName, email: referrerEmail });
  // Publish only what the worker will accept and render.
  if (!parseApplicationHomepage(record, row.code)) return failure('invalid_request', 400);
  await db
    .prepare(
      `INSERT INTO referrals (id, code, user_id, referrer_name, referrer_email, ip_hash, session_hash,
         source_code, recipient_name, recipient_email, role, company, note, status, created_at, decided_at,
         network_id, parent_code)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?, ?, ?, ?)`,
    )
    .bind(row.id, row.code, row.user_id, row.referrer_name, row.referrer_email, row.ip_hash,
      row.session_hash ?? null, row.source_code, row.recipient_name, row.recipient_email, row.role,
      row.company, row.note, now, now, origin?.id ?? null, parent)
    .run();
  await bucket.put(row.code + '.json', JSON.stringify(record), {
    httpMetadata: { contentType: 'application/json' },
  });
  log('published');

  const link = SITE_ORIGIN + '/' + row.code;
  if (env.BREVO_API_KEY) {
    if (recipientEmail) {
      try {
        await deps.notify(env, {
          to: recipientEmail,
          subject: `${referrerName} (${referrerEmail}) referred James Poer to you`,
          text: [
            'Hi ' + recipientName + ',',
            '',
            `${referrerName} (${referrerEmail}) referred James Poer to you. ${forLine(row)}.`,
            '',
            'Their note:',
            '',
            note,
            '',
            `James's card with this note: ${link}`,
            '',
            'Reply to this email to reach James.',
          ].join('\n'),
          tag: 'referral',
        });
        row.emailed_at = deps.now();
        await db.prepare('UPDATE referrals SET emailed_at = ? WHERE id = ?').bind(row.emailed_at, row.id).run();
        log('emailed');
      } catch {
        log('email_failed');
      }
    }
    const recipient = recipientEmail ? `${recipientName} <${recipientEmail}>` : recipientName;
    const deliveryStatus = recipientEmail
      ? `Recipient email ${row.emailed_at ? 'sent' : 'not sent'}.`
      : 'The referrer chose to share the link personally.';
    waitUntil(
      deps
        .notify(env, {
          to: OWNER_INBOX,
          subject: 'New referral: ' + role,
          text: [
            `${referrerName} <${referrerEmail}> created a referral for ${recipient}.`,
            forLine(row),
            '',
            note,
            '',
            `Live card: ${link}`,
            `${deliveryStatus} Revoke from the Refer James panel on any Me card.`,
          ].join('\n'),
          tag: 'referral-sent',
        })
        .catch(() => log('notify_failed')),
    );
  }
  const headers: HeadersInit = session?.renewal ? { 'Set-Cookie': session.renewal } : {};
  return json({ referral: view(row) }, 201, headers);
}

async function knownParent(db: AuthDatabase, code: string) {
  if (!/^c-[a-z0-9]{4,16}$/.test(code)) return null;
  const label = sourceLabel(code);
  if (label && /^c-t[wbd][0-9a-f]{14}$/.test(code)) {
    await db.prepare("INSERT OR IGNORE INTO campaign_history(code,kind,label) VALUES(?,'pdf',?)").bind(code,label).run();
  }
  const row = await db.prepare(`SELECT h.code FROM campaign_history h
    LEFT JOIN referrals r ON h.referral_id=r.id LEFT JOIN mynetwork n ON h.network_id=n.id
    WHERE h.code=? AND (h.kind IN ('source','pdf','job') OR r.status='approved'
    OR n.status IN ('published','sending','sent','failed'))`).bind(code).first<{code:string}>();
  return row?.code ?? null;
}

// UNION deduplicates nodes, including any loop in historic data. No generation limit.
async function history(request: Request, env: ReferralEnv & { ACCOUNTS: AuthDatabase }, deps: ReferralDeps, code: string) {
  const session = await authorize(request, env, 'owner', deps);
  if (session instanceof Response) return session;
  if (!/^c-[a-z0-9]{4,16}$/.test(code)) return failure('invalid_request',400);
  const db = env.ACCOUNTS;
  if (request.method === 'POST') {
    const body = await readBody(request);
    const parent = body?.['parentCode'];
    if (typeof parent !== 'string' || parent === code || !await knownParent(db,parent))
      return failure('invalid_request',400);
    const card = await env.HOMEPAGE_APPLICATIONS?.head?.(code + '.json');
    if (!card?.customMetadata?.['owner']) return failure('not_found',404);
    await db.prepare("INSERT OR IGNORE INTO campaign_history(code,parent_code,kind,label) VALUES (?,?,'job','Job')")
      .bind(code,parent).run();
    const saved = await db.prepare('SELECT parent_code,kind FROM campaign_history WHERE code=?')
      .bind(code).first<{parent_code:string;kind:string}>();
    if (saved?.kind !== 'job' || saved.parent_code !== parent) return json({error:'conflict'},409);
  }
  const { results } = await db.prepare(`WITH RECURSIVE chain(code,parent_code,kind,label) AS (
    SELECT code,parent_code,kind,label FROM campaign_history WHERE code=?
    UNION SELECT h.code,h.parent_code,h.kind,h.label FROM campaign_history h JOIN chain c ON c.parent_code=h.code
  ) SELECT * FROM chain`).bind(code).all<{code:string;parent_code:string|null;kind:string;label:string}>();
  if (!results.length) return failure('not_found',404);
  const byCode = new Map(results.map(row => [row.code,row]));
  const path = [];
  let current = byCode.get(code);
  while (current) {
    path.push(current);
    byCode.delete(current.code);
    current = byCode.get(current.parent_code ?? '');
  }
  return json({ path: path.reverse() });
}

async function review(request: Request, env: ReferralEnv & { ACCOUNTS: AuthDatabase }, deps: ReferralDeps) {
  const session = await authorize(request, env, 'owner', deps);
  if (session instanceof Response) return session;
  const { results } = await env.ACCOUNTS
    .prepare(
      "SELECT * FROM referrals WHERE status = 'approved' ORDER BY created_at DESC LIMIT 50",
    )
    .all<ReferralRow>();
  const { results: edges } = await env.ACCOUNTS.prepare(`WITH RECURSIVE chain(code,parent_code,label) AS (
    SELECT h.code,h.parent_code,h.label FROM campaign_history h JOIN
      (SELECT code FROM referrals WHERE status='approved' ORDER BY created_at DESC LIMIT 50) r ON r.code=h.code
    UNION SELECT h.code,h.parent_code,h.label FROM campaign_history h JOIN chain c ON c.parent_code=h.code
  ) SELECT * FROM chain`).all<{code:string;parent_code:string|null;label:string}>();
  const byCode = new Map(edges.map(row => [row.code,row]));
  return json({ referrals: results.map(row => {
    const seen = new Set<string>();
    const labels = [];
    let at = byCode.get(row.code);
    while (at && !seen.has(at.code)) {
      seen.add(at.code);
      labels.push(at.label);
      at = byCode.get(at.parent_code ?? '');
    }
    return { ...view(row), history: labels.reverse() };
  }) });
}

async function revoke(
  request: Request,
  env: ReferralEnv & { ACCOUNTS: AuthDatabase },
  deps: ReferralDeps,
  id: string,
): Promise<Response> {
  const session = await authorize(request, env, 'owner', deps);
  if (session instanceof Response) return session;
  const row = await env.ACCOUNTS
    .prepare(
      'SELECT * FROM referrals WHERE id = ?',
    )
    .bind(id)
    .first<ReferralRow>();
  if (!row || row.status !== 'approved') return failure('not_found', 404);
  const bucket = env.HOMEPAGE_APPLICATIONS;
  if (!bucket) return failure('unavailable', 503);
  await bucket.delete(row.code + '.json');
  await env.ACCOUNTS
    .prepare("UPDATE referrals SET status = 'revoked', decided_at = ? WHERE id = ? AND status = 'approved'")
    .bind(deps.now(), id)
    .run();
  log('revoked');
  return json({ referral: view({ ...row, status: 'revoked' }) });
}

export async function handleReferrals(
  request: Request,
  env: ReferralEnv,
  deps: ReferralDeps = defaultDeps,
  waitUntil: (promise: Promise<unknown>) => void = () => {},
): Promise<Response> {
  const { pathname, search } = new URL(request.url);
  if (!env.ACCOUNTS) return failure('unavailable', 503);
  const bound = { ...env, ACCOUNTS: env.ACCOUNTS };
  const parts = pathname.replace(/^\/api\/referrals\/?/, '').split('/').filter(Boolean);
  try {
    if (parts[0] === 'mynetwork' && !search)
      return await handleNetwork(request, bound, deps, parts.slice(1));
    if (search || parts.length > 2) return failure('invalid_request', 400);
    if (parts[0] === 'history' && parts.length === 2 && (request.method === 'GET' || request.method === 'POST')) {
      if (request.method === 'POST' && !sameOriginJson(request)) return failure('forbidden',403);
      return await history(request,bound,deps,parts[1]);
    }
    if (request.method === 'GET') {
      if (parts.length === 1 && parts[0] === 'review') return await review(request, bound, deps);
      return failure('not_found', 404);
    }
    if (request.method !== 'POST') return failure('invalid_request', 405);
    if (!sameOriginJson(request)) {
      log('origin_rejected');
      return failure('forbidden', 403);
    }
    if (parts.length === 0) return await create(request, bound, deps, waitUntil);
    const [id, action] = parts;
    if (parts.length === 2 && ID.test(id) && action === 'revoke') return await revoke(request, bound, deps, id);
    return failure('not_found', 404);
  } catch {
    log('error');
    return failure('unavailable', 503);
  }
}
