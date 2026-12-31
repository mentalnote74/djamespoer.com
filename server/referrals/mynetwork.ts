// SCRUM-429. This is a separate, authenticated owner workflow. A guest's typed
// sender details (even James's exact address) can never opt into this handler.
import { authorize, sameOriginJson, type AuthDatabase } from '../auth/auth';
import { applicationKey } from '../homepage/application-key';
import { applicationRecordMaxBytes, parseApplicationHomepage } from '../../src/app/content/application-intro';
import { RESUME_AUDIENCE_CARDS } from '../../src/app/content/resume-cards';
import { SITE_ORIGIN } from '../../src/app/content/public-pages';
import {
  buildNetworkCard,
  invalidNetworkField,
  networkLabels,
  versions,
  outcomes,
  type NetworkInput,
  type NetworkItem,
} from '../../src/app/features/referrals/mynetwork-contract';
import type { ReferralDeps, ReferralEnv } from './referrals';

type Bound = ReferralEnv & { ACCOUNTS: AuthDatabase };
type Row = {
  id: string;
  code: string;
  content: string;
  status: NetworkItem['status'];
  created_at: number;
  updated_at: number;
  emailed_at: number | null;
  outcome: NetworkItem['outcome'];
  referrals?: number;
};

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const emailAddress = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const limits = { recipientName: 80, recipientEmail: 254, campaign: 100, subject: 140, note: 2000 };
const tracker = `SELECT n.*, (SELECT count(*) FROM referrals r WHERE r.network_id = n.id) AS referrals
  FROM mynetwork n WHERE n.owner_id = ?`;

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
const invalid = (field: string) => json({ error: 'invalid_field', field }, 400);
const conflict = () => json({ error: 'conflict' }, 409);
const unavailable = () => json({ error: 'unavailable' }, 503);

async function view(row: Row): Promise<NetworkItem> {
  const input: NetworkInput = JSON.parse(row.content);
  return {
    ...input,
    id: row.id,
    code: row.code,
    status: row.status,
    outcome: row.outcome,
    category: 'mynetwork',
    objective: input.version === 'consulting' ? 'consulting' : 'employment',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    emailedAt: row.emailed_at,
    referrals: row.referrals ?? 0,
    attributionKey: await applicationKey(row.code),
  };
}

// Resolve only real, active parents. Never copy a contact's greeting, note or
// recipient information to a downstream guest card.
export async function networkOrigin(db: AuthDatabase, code: string) {
  if (!/^c-[0-9a-f]{16}$/.test(code)) return null;
  const parent = await db.prepare(
    `SELECT id, json_extract(content, '$.version') AS version FROM mynetwork
       WHERE code = ? AND status IN ('published','sending','sent','failed')
     UNION ALL
     SELECT n.id, json_extract(n.content, '$.version') FROM referrals r JOIN mynetwork n ON n.id = r.network_id
       WHERE r.code = ? AND r.status = 'approved' AND n.status NOT IN ('revoking','revoked') LIMIT 1`,
  ).bind(code, code).first<{ id: string; version: string }>();
  if (!parent) return null;
  const audience = RESUME_AUDIENCE_CARDS.find(card => card.assetId === parent.version);
  return { id: parent.id, fallback: audience?.fallback ?? null };
}

// Permit unfinished drafts. Persist only the declared fields, never client-supplied
// status, timestamps, destinations, ownership, HTML or public card records.
function readInput(raw: Record<string, unknown>): NetworkInput | Response {
  const fields = {} as Record<keyof typeof limits, string>;
  for (const key of Object.keys(limits) as (keyof typeof limits)[]) {
    const value = raw[key];
    if (typeof value !== 'string' || value.length > limits[key] ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value) ||
      (key !== 'note' && /[\r\n\t]/.test(value))) return invalid(key);
    fields[key] = value.replace(/\r\n?/g, '\n').trim();
  }
  const { version, accordion, buttons: selected } = raw;
  if (typeof version !== 'string' || !versions.some(option => option.assetId === version)) return invalid('version');
  if (accordion !== 'tmj' && accordion !== 'bullets') return invalid('accordion');
  if (!Array.isArray(selected) || selected.length > 4 || new Set(selected).size !== selected.length ||
      selected.some(value => typeof value !== 'string' || !Object.hasOwn(networkLabels, value))) return invalid('buttons');
  return { ...fields, version, accordion, buttons: selected };
}

async function save(
  db: AuthDatabase, owner: string, deps: ReferralDeps, raw: Record<string, unknown>,
): Promise<Response> {
  const input = readInput(raw);
  if (input instanceof Response) return input;

  const now = deps.now();
  const id = raw['id'];
  if (id !== undefined && (typeof id !== 'string' || !uuid.test(id))) return invalid('id');
  if (!id && raw['parentCode']) {
    const parent = raw['parentCode'];
    if (typeof parent !== 'string' || !await db.prepare('SELECT code FROM campaign_history WHERE code=?').bind(parent).first())
      return invalid('parentCode');
    input.parentCode = parent;
  }
  const content = JSON.stringify(input);
  const row = id
    ? await db.prepare(
        `UPDATE mynetwork SET content = json_set(?, '$.parentCode', json_extract(content, '$.parentCode')), updated_at = MAX(updated_at+1, ?)
         WHERE id = ? AND owner_id = ? AND status = 'draft' RETURNING *`,
      ).bind(content, now, id, owner).first<Row>()
    : await db.prepare(
        `INSERT INTO mynetwork (id, owner_id, code, content, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'draft', ?, ?) RETURNING *`,
      ).bind(crypto.randomUUID(), owner, 'c-' + deps.randomHex(), content, now, now).first<Row>();
  return row ? json({ item: await view(row) }, id ? 200 : 201) : conflict();
}

async function transition(
  env: Bound, owner: string, deps: ReferralDeps, id: string, action: string, params: Record<string, unknown>,
): Promise<Response> {
  const db = env.ACCOUNTS;
  const row = await db.prepare(tracker + ' AND n.id = ?').bind(owner, id).first<Row>();
  if (!row) return json({ error: 'not_found' }, 404);
  if (params['revision'] !== undefined && params['revision'] !== row.updated_at) return conflict();
  if (action === 'outcome') {
    const outcome = outcomes.find(value => value === params['outcome']);
    if (!outcome) return invalid('outcome');
    const updated = await db.prepare(
      `UPDATE mynetwork SET outcome = ?, updated_at = MAX(updated_at+1, ?)
       WHERE id = ? AND owner_id = ? AND updated_at = ?
       AND status NOT IN ('publishing', 'sending', 'revoking') RETURNING *`,
    ).bind(outcome, deps.now(), id, owner, row.updated_at).first<Row>();
    if (!updated) return conflict();
    return json({item: await view({...row,...updated})});
  }
  const input: NetworkInput = JSON.parse(row.content);

  // Claim the exact revision before any external side effect. Concurrent edits,
  // double clicks and browser retries cannot issue another send for this row.
  const move = async (next: Row['status']) => {
    const changed = await db.prepare(
      `UPDATE mynetwork SET status = ?, updated_at = MAX(updated_at+1, ?),
       emailed_at = CASE WHEN ? = 'sent' THEN ? ELSE emailed_at END
       WHERE id = ? AND owner_id = ? AND status = ? AND updated_at = ? RETURNING *`,
    ).bind(next, deps.now(), next, deps.now(), id, owner, row.status, row.updated_at).first<Row>();
    if (!changed) return false;
    Object.assign(row, changed);
    return true;
  };

  const key = row.code + '.json';
  const bucket = env.HOMEPAGE_APPLICATIONS;
  if (action === 'publish') {
    if (row.status !== 'draft') return conflict();
    if (!bucket) return unavailable();
    for (const key of ['recipientName', 'campaign', 'subject', 'note'] as const) {
      if (!input[key]) return invalid(key);
    }
    if (input.recipientEmail && !emailAddress.test(input.recipientEmail)) return invalid('recipientEmail');
    const field = invalidNetworkField(input);
    if (field) return invalid(field);
    const card = parseApplicationHomepage(buildNetworkCard(input, row.code), row.code);
    const payload = JSON.stringify(card);
    if (!card?.mynetwork || new TextEncoder().encode(payload).length > applicationRecordMaxBytes)
      return invalid('note');
    if (!(await move('publishing'))) return conflict();
    try {
      const stored = await bucket.put(key, payload, {
        onlyIf: { etagDoesNotMatch: '*' },
        httpMetadata: { contentType: 'application/json' },
      });
      if (stored === null) {
        await move('draft');
        return conflict();
      }
    } catch {
      await move('draft');
      return unavailable();
    }
    if (!(await move('published'))) return conflict();
  } else if (action === 'send') {
    if (row.status !== 'published') return conflict();
    if (!env.BREVO_API_KEY) return unavailable();
    const invalidField = invalidNetworkField(input);
    if (invalidField) return invalid(invalidField);
    if (!emailAddress.test(input.recipientEmail)) return invalid('recipientEmail');
    if (!(await move('sending'))) return conflict();
    let accepted = false;
    try {
      await deps.notify(env, {
        tag: 'mynetwork',
        to: input.recipientEmail,
        subject: input.subject,
        text: `Hi ${input.recipientName},\n\n${input.note}\n\nView my card: ${SITE_ORIGIN}/${row.code}`,
      });
      accepted = true;
    } catch {
      // An ambiguous timeout must never trigger a second email.
    }
    if (!(await move(accepted ? 'sent' : 'failed'))) return conflict();
    if (!accepted) return json({ error: 'email_failed', item: await view(row) }, 502);
  } else if (action === 'revoke') {
    if (!bucket) return unavailable();
    if (!['published', 'sent', 'failed', 'revoking'].includes(row.status)) return conflict();
    // Block sends first. A delete failure can be retried without ever reopening email.
    if (row.status !== 'revoking' && !(await move('revoking'))) return conflict();
    await bucket.delete(key);
    if (!(await move('revoked'))) return conflict();
  } else {
    return json({ error: 'not_found' }, 404);
  }
  return json({ item: await view(row) });
}

export async function handleNetwork(
  request: Request, env: Bound, deps: ReferralDeps, parts: string[],
): Promise<Response> {
  if (request.method === 'POST' && !sameOriginJson(request)) return json({ error: 'forbidden' }, 403);
  const session = await authorize(request, env, 'owner', deps);
  if (session instanceof Response) return session;
  const owner = session.user.id;
  let result: Response;
  if (request.method === 'GET' && !parts.length) {
    const rows = await env.ACCOUNTS.prepare(tracker + ' ORDER BY n.updated_at DESC').bind(owner).all<Row>();
    result = json({ items: await Promise.all(rows.results.map(view)) });
  } else if (request.method === 'POST') {
    const text = await request.text();
    if (text.length > 16384) return json({ error: 'invalid_request' }, 413);
    let raw: unknown;
    try { raw = JSON.parse(text); } catch { return json({ error: 'invalid_request' }, 400); }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return json({ error: 'invalid_request' }, 400);
    if (!parts.length) result = await save(env.ACCOUNTS, owner, deps, raw as Record<string, unknown>);
    else if (parts.length === 2 && uuid.test(parts[0]))
      result = await transition(env, owner, deps, parts[0], parts[1], raw as Record<string, unknown>);
    else return json({ error: 'not_found' }, 404);
  } else return json({ error: 'invalid_request' }, 405);
  if (session.renewal) result.headers.set('Set-Cookie', session.renewal);
  return result;
}
