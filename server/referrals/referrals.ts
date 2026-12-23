// SCRUM-417: "Refer James". A signed-in visitor who knows a better fit writes a note to the
// person they're referring James to, and why.
//
// Sending does three things at once, with no approval step: it publishes a homepage record at
// the referral's opaque /c-… code with the note as the Me card's personal note, it emails that
// link and note to the recipient, and it tells the owner. Who sent it comes from the SCRUM-252
// session, never from the browser, and the row keeps the account and session hash behind it,
// so any abuse traces back to one person. Every word the referrer typed renders as escaped
// text. The owner can still revoke a card, which deletes the record and restores the default.
import {
  authorize,
  brevoSend,
  sameOriginJson,
  type AuthDatabase,
  type AuthEnv,
  type SignInEmail,
} from '../auth/auth';
import { PROFESSIONAL_NAME, SITE_ORIGIN } from '../../src/app/content/public-pages';
import { publishedHomepageCampaigns } from '../../src/app/content/campaign-path';
import { parseApplicationHomepage } from '../../src/app/content/application-intro';
import {
  cleanReferralText,
  invalidReferralField,
  type ReferralErrorType,
  type ReferralField,
  type ReferralStatus,
  type ReferralView,
} from '../../src/app/features/referrals/referrals-contract';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** Per account: three referrals in ten minutes and ten a day. The owner isn't limited. */
export const BURST = { count: 3, window: 10 * MINUTE };
export const DAILY = { count: 10, window: DAY };
const BODY_LIMIT = 8 * 1024;
const OWNER_INBOX = 'djamespoer@djamespoer.com';
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Where referral cards are published: the same R2 bucket as employer cards. */
export interface ReferralBucket {
  put(key: string, value: string, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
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
  user_id: string;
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
  referrer?: string;
  referrer_email?: string;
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

function view(row: ReferralRow, owner: boolean): ReferralView {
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
    ...(owner && row.referrer ? { referrer: row.referrer, referrerEmail: row.referrer_email } : {}),
  };
}

const forLine = (row: ReferralRow) => 'For: ' + row.role + (row.company ? ' at ' + row.company : '');

/** The homepage record a referral publishes: the note is the Me card's personal note. Exported for tests. */
export function referralRecord(row: ReferralRow, referrer: { name: string; email: string }) {
  const greeting = row.recipient_name ? ['Hi ' + row.recipient_name + ','] : [];
  // The heading names the sender and their verified sign-in email. Its asterisk points to the
  // privacy policy, which holds the fine print.
  const named = 'Referred by ' + referrer.name + ' (' + referrer.email + ')*';
  const subtitle = named.length <= 116 ? named : ('Referred by ' + referrer.email).slice(0, 115) + '*';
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
    sections: {
      'before-contact': {
        heading: '* About referrals',
        links: [{ label: 'Privacy policy', href: '/privacy-policy#referrals' }],
      },
    },
  };
}

async function create(
  request: Request,
  env: ReferralEnv & { ACCOUNTS: AuthDatabase },
  deps: ReferralDeps,
  waitUntil: (promise: Promise<unknown>) => void,
): Promise<Response> {
  const session = await authorize(request, env, 'member', deps);
  if (session instanceof Response) return session;
  const input = await readBody(request);
  if (!input) return failure('invalid_request', 400);

  const recipientName = cleanReferralText(input['recipientName']);
  const recipientEmail = cleanReferralText(input['recipientEmail'])?.toLowerCase() ?? null;
  const role = cleanReferralText(input['role']);
  const company = cleanReferralText(input['company'] ?? '');
  const note = cleanReferralText(input['note']);
  if (recipientName === null || recipientEmail === null || role === null || company === null || note === null)
    return failure('invalid_request', 400);
  const field = invalidReferralField({ recipientName, recipientEmail, role, company, note });
  if (field) return failure('invalid_field', 400, field);

  // Only a published card can be the base; anything else falls back to the default homepage.
  const source = typeof input['sourceCode'] === 'string' ? input['sourceCode'] : '';
  const sourceCode = publishedHomepageCampaigns.includes(source) ? source : null;

  const db = env.ACCOUNTS;
  const now = deps.now();
  const { user } = session;
  if (user.role !== 'owner') {
    for (const { count, window } of [BURST, DAILY]) {
      const recent = await db
        .prepare('SELECT COUNT(*) AS n FROM referrals WHERE user_id = ? AND created_at > ?')
        .bind(user.id, now - window)
        .first<{ n: number }>();
      if ((recent?.n ?? 0) >= count) {
        log('rate_limited');
        return failure('rate_limited', 429);
      }
    }
  }

  const bucket = env.HOMEPAGE_APPLICATIONS;
  if (!bucket) return failure('unavailable', 503);

  const row: ReferralRow = {
    id: crypto.randomUUID(),
    code: 'c-' + deps.randomHex(),
    user_id: user.id,
    source_code: sourceCode,
    recipient_name: recipientName,
    recipient_email: recipientEmail,
    session_hash: session.tokenHash,
    role,
    company: company || null,
    note,
    status: 'approved',
    created_at: now,
    emailed_at: null,
  };
  const record = referralRecord(row, { name: user.display_name, email: user.email });
  // Publish only what the worker will accept and render.
  if (!parseApplicationHomepage(record, row.code)) return failure('invalid_request', 400);
  await db
    .prepare(
      `INSERT INTO referrals (id, code, user_id, source_code, recipient_name, recipient_email, session_hash,
         role, company, note, status, created_at, decided_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?, ?)`,
    )
    .bind(row.id, row.code, row.user_id, row.source_code, row.recipient_name, row.recipient_email,
      row.session_hash, row.role, row.company, row.note, now, now)
    .run();
  await bucket.put(row.code + '.json', JSON.stringify(record), {
    httpMetadata: { contentType: 'application/json' },
  });
  log('published');

  const link = SITE_ORIGIN + '/' + row.code;
  if (env.BREVO_API_KEY) {
    try {
      await deps.notify(env, {
        to: recipientEmail,
        subject: `${user.display_name} (${user.email}) referred James Poer to you`,
        text: [
          'Hi ' + recipientName + ',',
          '',
          `${user.display_name} (${user.email}) referred James Poer to you. ${forLine(row)}.`,
          '',
          'Their note:',
          '',
          note,
          '',
          `James's card with this note: ${link}`,
          '',
          `${user.email} wrote and sent this while signed in on djamespoer.com. James did not write it. Reply to reach James.`,
        ].join('\n'),
        tag: 'referral',
      });
      row.emailed_at = deps.now();
      await db.prepare('UPDATE referrals SET emailed_at = ? WHERE id = ?').bind(row.emailed_at, row.id).run();
      log('emailed');
    } catch {
      log('email_failed');
    }
    waitUntil(
      deps
        .notify(env, {
          to: OWNER_INBOX,
          subject: 'New referral: ' + role,
          text: [
            `${user.display_name} <${user.email}> referred you to ${recipientName} <${recipientEmail}>.`,
            forLine(row),
            '',
            note,
            '',
            `Live card: ${link}`,
            `Recipient email ${row.emailed_at ? 'sent' : 'not sent'}. Revoke from the Refer James panel on any Me card.`,
          ].join('\n'),
          tag: 'referral-sent',
        })
        .catch(() => log('notify_failed')),
    );
  }
  const headers: HeadersInit = session.renewal ? { 'Set-Cookie': session.renewal } : {};
  return json({ referral: view(row, false) }, 201, headers);
}

async function mine(request: Request, env: ReferralEnv & { ACCOUNTS: AuthDatabase }, deps: ReferralDeps) {
  const session = await authorize(request, env, 'member', deps);
  if (session instanceof Response) return session;
  const { results } = await env.ACCOUNTS
    .prepare('SELECT * FROM referrals WHERE user_id = ? ORDER BY created_at DESC LIMIT 20')
    .bind(session.user.id)
    .all<ReferralRow>();
  const viewer = { name: session.user.display_name, email: session.user.email, owner: session.user.role === 'owner' };
  return json({ viewer, referrals: results.map(row => view(row, false)) });
}

async function review(request: Request, env: ReferralEnv & { ACCOUNTS: AuthDatabase }, deps: ReferralDeps) {
  const session = await authorize(request, env, 'owner', deps);
  if (session instanceof Response) return session;
  const { results } = await env.ACCOUNTS
    .prepare(
      `SELECT r.*, u.display_name AS referrer, u.email AS referrer_email
       FROM referrals r JOIN users u ON u.id = r.user_id
       WHERE r.status = 'approved' ORDER BY r.created_at DESC LIMIT 50`,
    )
    .all<ReferralRow>();
  return json({ referrals: results.map(row => view(row, true)) });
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
      `SELECT r.*, u.display_name AS referrer, u.email AS referrer_email
       FROM referrals r JOIN users u ON u.id = r.user_id WHERE r.id = ?`,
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
  return json({ referral: view({ ...row, status: 'revoked' }, true) });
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
    if (search || parts.length > 2) return failure('invalid_request', 400);
    if (request.method === 'GET') {
      if (parts.length === 1 && parts[0] === 'mine') return await mine(request, bound, deps);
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
