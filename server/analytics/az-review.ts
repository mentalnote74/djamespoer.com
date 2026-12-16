import { authorize, type AuthEnv } from '../auth/auth';
import { pollQuestion, type PollCount, type PollEvent } from '../../src/app/content/polls';
import { PUBLIC_PAGES } from '../../src/app/content/public-pages';

const headers = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };
const publicPages = new Set(['/', ...PUBLIC_PAGES.map(({ path }) => '/' + path)]);

export async function collectPoll(request: Request, env: AuthEnv): Promise<Response> {
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { ...headers, Allow: 'POST' } });
  const url = new URL(request.url);
  if (request.headers.get('Origin') !== url.origin || (request.headers.get('Sec-Fetch-Site') ?? 'same-origin') !== 'same-origin') {
    return new Response(null, { status: 403, headers });
  }
  const length = Number(request.headers.get('Content-Length'));
  if (url.search || !Number.isInteger(length) || length < 2 || length > 1024 ||
      request.headers.get('Content-Type') !== 'application/json') {
    return new Response(null, { status: 400, headers });
  }
  if (!env.ACCOUNTS || !env.AUTH_LIMITER) return new Response(null, { status: 503, headers });
  try {
    const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
    if (!(await env.AUTH_LIMITER.limit({ key: 'poll:' + ip })).success) {
      return new Response(null, { status: 429, headers });
    }
    let parsed: unknown;
    try {
      parsed = await request.json();
    } catch {
      return new Response(null, { status: 400, headers });
    }
    if (!parsed || typeof parsed !== 'object') return new Response(null, { status: 400, headers });
    const { poll, revision, page, placement, question, option } = parsed as PollEvent;
    const valid = [poll, revision, question, placement].every(value =>
      typeof value === 'string' && /^[a-zA-Z0-9_-]{1,48}$/.test(value));
    const definition = valid ? pollQuestion(poll, revision, question) : undefined;
    if (!definition || !publicPages.has(page) || (option !== '' && !definition.answers.some(([id]) => id === option))) {
      return new Response(null, { status: 400, headers });
    }
    const day = new Date().toISOString().slice(0, 10);
    await env.ACCOUNTS.prepare(
      `INSERT INTO poll_counts (day, poll, revision, page, placement, question, option, count)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)
       ON CONFLICT(day, poll, revision, page, placement, question, option)
       DO UPDATE SET count = count + 1`,
    ).bind(day, poll, revision, page, placement, question, option).run();
    return new Response(null, { status: 204, headers });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}

export async function reviewPolls(request: Request, env: AuthEnv): Promise<Response> {
  try {
    const session = await authorize(request, env, 'owner');
    if (session instanceof Response) return Response.json(null, { status: session.status, headers });
    if (request.method !== 'GET') return new Response(null, { status: 405, headers: { ...headers, Allow: 'GET' } });
    if (new URL(request.url).search) return Response.json(null, { status: 400, headers });
    const now = Date.now();
    const start = new Date(now - 29 * 86400000).toISOString().slice(0, 10);
    const end = new Date(now).toISOString().slice(0, 10);
    const { results } = await env.ACCOUNTS!.prepare(
      `SELECT poll, revision, page, placement, question, option, SUM(count) AS count
       FROM poll_counts WHERE day BETWEEN ? AND ?
       GROUP BY poll, revision, page, placement, question, option
       ORDER BY page, poll, revision, placement, question, option`,
    ).bind(start, end).all<PollCount>();
    return Response.json({ start, end, rows: results }, { headers });
  } catch {
    return Response.json(null, { status: 503, headers });
  }
}
