// SCRUM-253: blog comments for signed-in readers, approved by James before they appear.
//
// Every permission check happens here: who is signed in comes from the SCRUM-252 session
// (`currentSession` / `authorize`), never from the browser. Comments are plain text, stored
// as written and rendered by Angular as text, so nothing a reader types becomes markup or a link.
import {
  authorize,
  brevoSend,
  currentSession,
  sameOriginJson,
  type AuthDatabase,
  type AuthEnv,
  type CurrentSession,
  type SignInEmail,
} from '../auth/auth';
import { SITE_ORIGIN } from '../../src/app/content/public-pages';
import { commentThreadForSlug } from '../../src/app/content/comment-threads';
import {
  COMMENT_MAX,
  cleanCommentBody,
  commentLength,
  type CommentErrorType,
  type CommentView,
  type CommentsResponse,
  type PendingCommentsResponse,
} from '../../src/app/features/comments/comments-contract';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** Per account: three comments in ten minutes and twenty a day. The owner isn't limited. */
export const BURST = { count: 3, window: 10 * MINUTE };
export const DAILY = { count: 20, window: DAY };
const BODY_LIMIT = 16 * 1024;
/** Where James hears about new comments: the site's own address, not a repo secret. */
const OWNER_INBOX = 'djamespoer@djamespoer.com';
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export interface CommentsDeps {
  now(): number;
  notify(env: AuthEnv, message: SignInEmail): Promise<void>;
}
const defaultDeps: CommentsDeps = { now: () => Date.now(), notify: brevoSend };

function json(body: unknown, status = 200, headers: HeadersInit = {}): Response {
  const response = Response.json(body, { status, headers });
  if (!response.headers.has('Cache-Control')) response.headers.set('Cache-Control', 'no-store');
  return response;
}
const failure = (error: CommentErrorType, status: number, headers: HeadersInit = {}) =>
  json({ error }, status, headers);

function log(outcome: string): void {
  console.log(JSON.stringify({ event: 'comments', outcome }));
}

async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  const text = await request.text();
  if (text.length > BODY_LIMIT) return null;
  if (!text) return {};
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

interface CommentRow {
  id: string;
  user_id: string;
  author: string;
  body: string;
  status: 'pending' | 'approved';
  created_at: number;
  owner: number;
}

const view = (row: CommentRow, viewerId: string | null): CommentView => ({
  id: row.id,
  author: row.author,
  body: row.body,
  createdAt: row.created_at,
  status: row.status,
  mine: row.user_id === viewerId,
  owner: row.owner === 1,
});

/** Approved comments for everyone, plus your own pending ones, plus every pending one for the owner. */
async function list(db: AuthDatabase, slug: string, session: CurrentSession | null) {
  const user = session?.user ?? null;
  const owner = user?.role === 'owner';
  const { results } = await db
    .prepare(
      `SELECT c.id, c.user_id, u.display_name AS author, c.body, c.status, c.created_at,
              (u.role = 'owner') AS owner
       FROM comments c JOIN users u ON u.id = c.user_id
       WHERE c.article_slug = ? AND (c.status = 'approved' OR ? = 1 OR c.user_id = ?)
       ORDER BY c.created_at, c.id`,
    )
    .bind(slug, owner ? 1 : 0, user?.id ?? '')
    .all<CommentRow>();
  const body: CommentsResponse = {
    comments: results.map((row) => view(row, user?.id ?? null)),
    viewer: { signedIn: !!user, owner },
  };
  return body;
}

async function post(
  request: Request,
  env: AuthEnv & { ACCOUNTS: AuthDatabase },
  deps: CommentsDeps,
  slug: string,
  waitUntil: (promise: Promise<unknown>) => void,
): Promise<Response> {
  const session = await authorize(request, env, 'member', deps);
  if (session instanceof Response) return session;
  const input = await readBody(request);
  if (!input) return failure('invalid_request', 400);
  const text = cleanCommentBody(input['body']);
  if (text === null) return failure('invalid_request', 400);
  if (!text) return failure('empty', 400);
  if (commentLength(text) > COMMENT_MAX) return failure('too_long', 400);
  const db = env.ACCOUNTS;
  const now = deps.now();
  const { user } = session;
  if (user.role !== 'owner') {
    for (const { count, window } of [BURST, DAILY]) {
      const recent = await db
        .prepare('SELECT COUNT(*) AS n FROM comments WHERE user_id = ? AND created_at > ?')
        .bind(user.id, now - window)
        .first<{ n: number }>();
      if ((recent?.n ?? 0) >= count) {
        log('rate_limited');
        return failure('rate_limited', 429);
      }
    }
  }
  // The owner's own comments need no approval.
  const status = user.role === 'owner' ? 'approved' : 'pending';
  const row: CommentRow = {
    id: crypto.randomUUID(),
    user_id: user.id,
    author: user.display_name,
    body: text,
    status,
    created_at: now,
    owner: user.role === 'owner' ? 1 : 0,
  };
  await db
    .prepare(
      `INSERT INTO comments (id, article_slug, user_id, body, status, created_at, approved_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(row.id, slug, user.id, text, status, now, status === 'approved' ? now : null)
    .run();
  log('posted');
  const thread = commentThreadForSlug(slug);
  if (status === 'pending' && env.BREVO_API_KEY && thread) {
    const { title, path } = thread;
    waitUntil(
      deps
        .notify(env, {
          to: OWNER_INBOX,
          subject: `Comment waiting: ${title}`,
          text: [
            `${user.display_name} commented on "${title}". It's waiting for your approval:`,
            '',
            text,
            '',
            `Approve or delete it on the page: ${SITE_ORIGIN}${path}#comments`,
          ].join('\n'),
          tag: 'comment-waiting',
        })
        .catch(() => log('notify_failed')),
    );
  }
  const headers: HeadersInit = session.renewal ? { 'Set-Cookie': session.renewal } : {};
  return json({ comment: view(row, user.id) }, 201, headers);
}

async function moderate(
  request: Request,
  env: AuthEnv & { ACCOUNTS: AuthDatabase },
  deps: CommentsDeps,
  id: string,
  action: 'approve' | 'delete',
): Promise<Response> {
  const session = await authorize(request, env, action === 'approve' ? 'owner' : 'member', deps);
  if (session instanceof Response) return session;
  const input = await readBody(request);
  if (!input) return failure('invalid_request', 400);
  const db = env.ACCOUNTS;
  const owner = session.user.role === 'owner';
  const found = await db
    .prepare('SELECT user_id FROM comments WHERE id = ?')
    .bind(id)
    .first<{ user_id: string }>();
  // Someone else's comment answers the same as a missing one, so ids can't be probed.
  if (!found || (!owner && found.user_id !== session.user.id)) return failure('not_found', 404);
  if (action === 'approve')
    await db
      .prepare(
        "UPDATE comments SET status = 'approved', approved_at = ? WHERE id = ? AND status = 'pending'",
      )
      .bind(deps.now(), id)
      .run();
  else await db.prepare('DELETE FROM comments WHERE id = ?').bind(id).run();
  log(action === 'approve' ? 'approved' : 'deleted');
  const headers: HeadersInit = session.renewal ? { 'Set-Cookie': session.renewal } : {};
  return json({ ok: true }, 200, headers);
}

async function pending(
  request: Request,
  env: AuthEnv & { ACCOUNTS: AuthDatabase },
  deps: CommentsDeps,
): Promise<Response> {
  const session = await authorize(request, env, 'owner', deps);
  if (session instanceof Response) return session;
  const { results } = await env.ACCOUNTS.prepare(
    `SELECT article_slug AS slug, COUNT(*) AS count FROM comments
     WHERE status = 'pending' GROUP BY article_slug ORDER BY article_slug`,
  ).all<{ slug: string; count: number }>();
  const body: PendingCommentsResponse = { pending: results };
  return json(body);
}

/**
 * Every /api/comments/* request:
 *   GET  /api/comments/<slug>            the thread
 *   POST /api/comments/<slug>            { body } posts a comment (signed in)
 *   POST /api/comments/<id>/approve      owner only
 *   POST /api/comments/<id>/delete       the author, or the owner
 *   GET  /api/comments/pending           owner only: waiting comments per article
 */
export async function handleComments(
  request: Request,
  env: AuthEnv,
  deps: CommentsDeps = defaultDeps,
  waitUntil: (promise: Promise<unknown>) => void = () => {},
): Promise<Response> {
  const { pathname, search } = new URL(request.url);
  if (!env.ACCOUNTS) return failure('unavailable', 503);
  const bound = { ...env, ACCOUNTS: env.ACCOUNTS };
  const [first, action, ...rest] = pathname.slice('/api/comments/'.length).split('/');
  try {
    if (rest.length || search) return failure('invalid_request', 400);
    if (request.method === 'GET') {
      if (action) return failure('invalid_request', 404);
      if (first === 'pending') return await pending(request, bound, deps);
      if (!commentThreadForSlug(first)) return failure('not_found', 404);
      const session = await currentSession(request, env, deps);
      const headers: Record<string, string> = session
        ? session.renewal
          ? { 'Set-Cookie': session.renewal }
          : {}
        : // Signed-out readers all see the same approved list.
          { 'Cache-Control': 'public, max-age=60', Vary: 'Cookie' };
      return json(await list(bound.ACCOUNTS, first, session), 200, headers);
    }
    if (request.method !== 'POST') return failure('invalid_request', 405, { Allow: 'GET, POST' });
    if (!sameOriginJson(request)) {
      log('origin_rejected');
      return failure('forbidden', 403);
    }
    if (!action) {
      if (!commentThreadForSlug(first)) return failure('not_found', 404);
      return await post(request, bound, deps, first, waitUntil);
    }
    if (!ID.test(first) || (action !== 'approve' && action !== 'delete'))
      return failure('invalid_request', 404);
    return await moderate(request, bound, deps, first, action);
  } catch {
    log('error');
    return failure('unavailable', 503);
  }
}
