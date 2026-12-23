// SCRUM-417: "Refer James". A signed-in visitor who knows a better fit writes their own note.
//
// Who is signed in comes from the SCRUM-252 session, never from the browser. A referral is
// private until the owner approves it. Approval publishes one homepage record at the
// referral's opaque /c-… code, reusing the employer-card pipeline: the worker serves it, and
// every word the referrer typed is rendered as escaped text. Revoking deletes the record, so
// the code falls back to the default homepage.
import {
  authorize,
  brevoSend,
  sameOriginJson,
  type AuthDatabase,
  type AuthEnv,
  type SignInEmail,
} from '../auth/auth';
import { SITE_ORIGIN } from '../../src/app/content/public-pages';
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

/** Where approved referral cards are published: the same R2 bucket as employer cards. */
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
  role: string;
  company: string | null;
  note: string;
  status: ReferralStatus;
  created_at: number;
  referrer?: string;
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
    role: row.role,
    company: row.company,
    note: row.note,
    status: row.status,
    createdAt: row.created_at,
    ...(owner && row.referrer ? { referrer: row.referrer } : {}),
  };
}

/** The homepage record an approved referral publishes. Exported for tests. */
export function referralRecord(row: ReferralRow, referrer: string) {
  const forLine = 'For: ' + row.role + (row.company ? ' at ' + row.company : '');
  return {
    code: row.code,
    fallback: row.source_code,
    intro: null,
    sections: {
      'after-me': {
        heading: ('Referred by ' + referrer).slice(0, 100),
        paragraphs: [row.note, forLine],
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

  const role = cleanReferralText(input['role']);
  const company = cleanReferralText(input['company'] ?? '');
  const note = cleanReferralText(input['note']);
  if (role === null || company === null || note === null) return failure('invalid_request', 400);
  const field = invalidReferralField({ role, company, note });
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

  const row: ReferralRow = {
    id: crypto.randomUUID(),
    code: 'c-' + deps.randomHex(),
    user_id: user.id,
    source_code: sourceCode,
    role,
    company: company || null,
    note,
    status: 'pending',
    created_at: now,
  };
  await db
    .prepare(
      `INSERT INTO referrals (id, code, user_id, source_code, role, company, note, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
    )
    .bind(row.id, row.code, row.user_id, row.source_code, row.role, row.company, row.note, row.created_at)
    .run();
  log('created');

  if (env.BREVO_API_KEY) {
    waitUntil(
      deps
        .notify(env, {
          to: OWNER_INBOX,
          subject: 'Referral waiting: ' + role,
          text: [
            `${user.display_name} wants to refer you for ${role}${company ? ' at ' + company : ''}:`,
            '',
            note,
            '',
            `Approve or reject it from the Refer James panel on any Me card while signed in: ${SITE_ORIGIN}/`,
          ].join('\n'),
          tag: 'referral-waiting',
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
  const viewer = { name: session.user.display_name, owner: session.user.role === 'owner' };
  return json({ viewer, referrals: results.map(row => view(row, false)) });
}

async function review(request: Request, env: ReferralEnv & { ACCOUNTS: AuthDatabase }, deps: ReferralDeps) {
  const session = await authorize(request, env, 'owner', deps);
  if (session instanceof Response) return session;
  const { results } = await env.ACCOUNTS
    .prepare(
      `SELECT r.*, u.display_name AS referrer FROM referrals r JOIN users u ON u.id = r.user_id
       WHERE r.status IN ('pending', 'approved') ORDER BY r.created_at DESC LIMIT 50`,
    )
    .all<ReferralRow>();
  return json({ referrals: results.map(row => view(row, true)) });
}

type Decision = 'approve' | 'reject' | 'revoke';
const transitions: Record<Decision, { from: ReferralStatus; to: ReferralStatus }> = {
  approve: { from: 'pending', to: 'approved' },
  reject: { from: 'pending', to: 'rejected' },
  revoke: { from: 'approved', to: 'revoked' },
};

async function decide(
  request: Request,
  env: ReferralEnv & { ACCOUNTS: AuthDatabase },
  deps: ReferralDeps,
  id: string,
  decision: Decision,
): Promise<Response> {
  const session = await authorize(request, env, 'owner', deps);
  if (session instanceof Response) return session;
  const row = await env.ACCOUNTS
    .prepare(
      `SELECT r.*, u.display_name AS referrer FROM referrals r JOIN users u ON u.id = r.user_id
       WHERE r.id = ?`,
    )
    .bind(id)
    .first<ReferralRow>();
  const { from, to } = transitions[decision];
  if (!row || row.status !== from) return failure('not_found', 404);

  const bucket = env.HOMEPAGE_APPLICATIONS;
  if (decision !== 'reject' && !bucket) return failure('unavailable', 503);
  if (decision === 'approve') {
    const record = referralRecord(row, row.referrer ?? 'a colleague');
    // Publish only what the worker will accept and render.
    if (!parseApplicationHomepage(record, row.code)) return failure('invalid_request', 400);
    await bucket!.put(row.code + '.json', JSON.stringify(record), {
      httpMetadata: { contentType: 'application/json' },
    });
  } else if (decision === 'revoke') {
    await bucket!.delete(row.code + '.json');
  }
  await env.ACCOUNTS
    .prepare('UPDATE referrals SET status = ?, decided_at = ? WHERE id = ? AND status = ?')
    .bind(to, deps.now(), id, from)
    .run();
  log(to);
  return json({ referral: view({ ...row, status: to }, true) });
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
    const [id, decision] = parts;
    if (parts.length === 2 && ID.test(id) && decision in transitions)
      return await decide(request, bound, deps, id, decision as Decision);
    return failure('not_found', 404);
  } catch {
    log('error');
    return failure('unavailable', 503);
  }
}
