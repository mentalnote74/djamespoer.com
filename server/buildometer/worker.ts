import { homepageCampaignId, referralCardPath } from '../../src/app/content/campaign-path';
import { parseData } from '../../src/app/components/buildometer/data/parse.ts';
import { acquireJira, type JiraConfig } from './jira.ts';
import { applyDeployments, deriveJira, emptyData } from './derive.ts';
import { applyProject } from './project.ts';
import type { BuildometerData } from '../../src/app/components/buildometer/data/contract.ts';
import { readReports, generateDailyReport, applyDailyHistory, reportDue } from './daily-report.ts';
import { dispatchScrumBrief, type ScrumDispatchEnv } from './scrum-dispatch.ts';
import { handleCoffee, type CoffeeEnv } from '../coffee/coffee';
import { handleTip, type TipEnv } from '../tip/tip';
import { handleAuth, type AuthEnv } from '../auth/auth';
import { handleComments } from '../comments/comments';
import { handleReferrals, type ReferralBucket } from '../referrals/referrals';
import { collectPoll, reviewPolls } from '../analytics/az-review';
import { pollEventsPath, pollReviewPath } from '../../src/app/content/polls';
import { handleNda, ndaAliasRedirect, type NdaEnv } from '../nda/nda';
import { applicationHomepageResponse, referralCardResponse, type ApplicationHomepageBucket } from '../homepage/application-homepage';
import { legacyApplicationRedirect } from '../homepage/legacy-application';
export interface Env extends ScrumDispatchEnv, CoffeeEnv, TipEnv, AuthEnv, NdaEnv {
  HOMEPAGE_APPLICATIONS?: ApplicationHomepageBucket & ReferralBucket;
  ASSETS: { fetch(request: Request): Promise<Response> };
}
export function createHandler(acquire = acquireJira) {
  let pending: Promise<BuildometerData> | undefined,
    cached: BuildometerData | undefined,
    cachedAt = 0;
  return async (request: Request, env: Env): Promise<Response> => {
    const url = new URL(request.url);
    if (url.pathname !== '/api/buildometer') return env.ASSETS.fetch(request);
    if (request.method !== 'GET')
      return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET' } });
    if (url.search) return new Response('No query parameters supported', { status: 400 });
    const asset = async (path: string): Promise<unknown> => {
      const r = await env.ASSETS.fetch(new Request(new URL(path, url)));
      if (!r.ok) throw Error('Evidence unavailable');
      return r.json();
    };
    if (!cached || Date.now() - cachedAt > 900000) {
      pending ??= (async () => {
        const now = new Date().toISOString();
        let data = emptyData(now);
        try {
          data = deriveJira(await acquire(env));
        } catch {
          try {
            const fallback = parseData(await asset('/data/buildometer-jira.json'));
            if (
              fallback.schemaVersion !== 1 ||
              !fallback.sources?.jira?.fetchedAt ||
              !fallback.metrics ||
              !fallback.series
            )
              throw Error('Invalid retained metrics');
            data = structuredClone(fallback);
            data.generatedAt = now;
            data.sources.jira.status =
              Date.now() - Date.parse(data.sources.jira.fetchedAt!) > 86400000
                ? 'stale'
                : 'snapshot';
            data.sources.jira.message =
              'Retained connector capture; live Jira runtime is unavailable. Values retain their original source date.';
          } catch {
            /* Missing source stays unavailable, never zero. */
          }
        }
        await Promise.all([
          asset('/data/deployment-history.json')
            .then((v) => applyDeployments(data, v))
            .catch(() => {
              data.sources.deployments = {
                status: 'unavailable',
                fetchedAt: null,
                message: 'Deployment evidence unavailable.',
              };
              data.metrics.deployments = {
                value: null,
                unit: 'activations / 7 days',
                reason: 'Deployment source could not be read.',
              };
              data.series.deployments = [];
            }),
          asset('/data/product-journal.json')
            .then((v) => {
              const j = v as { entries?: BuildometerData['journal'] };
              if (Array.isArray(j.entries)) data.journal = j.entries;
            })
            .catch(() => {
              data.journal = [];
            }),
        ]);
        try {
          applyProject(data, await asset('/data/buildometer-project.json'));
        } catch {
          // Never substitute Jira inventory or sprint scope for approved project evidence.
          data.metrics.completion = {
            value: null,
            unit: '%',
            reason: 'Approved project observation unavailable.',
          };
          for (const key of ['done', 'remaining', 'scopeChange', 'burndown'] as const)
            data.metrics[key] = {
              value: null,
              unit: 'story points',
              reason: 'Approved project observation unavailable.',
            };
          data.series.scope = [];
          data.series.burndown = [];
          data.supportingFacts.project = undefined;
        }
        data.generatedAt = now;
        cached = data;
        cachedAt = Date.now();
        return data;
      })().finally(() => {
        pending = undefined;
      });
      await pending;
    }
    const response = structuredClone(cached!);
    try {
      applyDailyHistory(response, await readReports(env));
    } catch {
      response.dailyReports = [];
      response.dailyReportsStatus = 'unavailable';
    }
    return Response.json(response, {
      headers: { 'Cache-Control': 'public, max-age=60', 'X-Content-Type-Options': 'nosniff' },
    });
  };
}
/**
 * SCRUM-259: the old Stripe return pages, kept only for checkouts started before the move. They
 * forward to Home, where the Coffee drawer shows the outcome, without leaking `session_id` in a
 * Referer header.
 */
export function tipReturnRedirect(request: Request): Response {
  const url = new URL(request.url);
  const target = new URL('/', url);
  target.searchParams.set('coffee', url.pathname === '/coffee/cancelled' ? 'cancelled' : 'thanks');
  const id = url.searchParams.get('session_id');
  if (id) target.searchParams.set('session_id', id);
  return new Response(null, {
    status: 302,
    headers: {
      Location: target.pathname + target.search,
      'Referrer-Policy': 'no-referrer',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}
const handle = createHandler();
/**
 * SCRUM-254: `_headers` covers static assets only, so Worker-first responses get the same
 * baseline here. HTML keeps any policy the asset shell already carries. API responses get a
 * deny-all CSP, since they are never rendered as pages or framed. Existing headers win.
 */
export function withSecurityHeaders(response: Response, pathname: string): Response {
  const headers = new Headers(response.headers);
  const api = pathname.startsWith('/api/');
  const baseline: Record<string, string> = {
    'Strict-Transport-Security': 'max-age=31536000',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': api ? 'DENY' : 'SAMEORIGIN',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  };
  if (api) baseline['Content-Security-Policy'] = "default-src 'none'; frame-ancestors 'none'";
  for (const [name, value] of Object.entries(baseline))
    if (!headers.has(name)) headers.set(name, value);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
interface WaitUntil {
  waitUntil(promise: Promise<unknown>): void;
}
async function route(request: Request, env: Env, ctx?: WaitUntil): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname.startsWith('/recruiters/') && ['GET', 'HEAD'].includes(request.method)) {
    const page = await env.ASSETS.fetch(request);
    if (page.status !== 404) return page;
    return env.ASSETS.fetch(new Request(new URL('/recruiters', url), { method: request.method }));
  }
  const ndaAlias = ndaAliasRedirect(url);
  if (ndaAlias) return ndaAlias;
  if (url.pathname === '/api/nda' || url.pathname.startsWith('/api/nda/'))
    return handleNda(request, env);
  const homeCode = homepageCampaignId(url.pathname);
  if (url.pathname === '/' && (request.method === 'GET' || request.method === 'HEAD')) {
    const alias = await legacyApplicationRedirect(url, env.HOMEPAGE_APPLICATIONS);
    if (alias) return alias;
  }
  if ((request.method === 'GET' || request.method === 'HEAD') && homeCode) {
    const application = await applicationHomepageResponse(request, homeCode, env.ASSETS, env.HOMEPAGE_APPLICATIONS);
    if (application) return application;
    const asset = await env.ASSETS.fetch(request);
    if (asset.status !== 404) return asset;
    return env.ASSETS.fetch(new Request(new URL('/', url), { method: request.method }));
  }
  if (/^\/thingamajob\/brief\/[^/]+\/?$/.test(url.pathname)) {
    if (request.method !== 'GET' && request.method !== 'HEAD')
      return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
    const shell = await env.ASSETS.fetch(
      new Request(new URL('/index.csr', url), {
        method: request.method,
      }),
    );
    const headers = new Headers(shell.headers);
    headers.set('Cache-Control', 'no-store');
    headers.set('X-Robots-Tag', 'noindex, nofollow');
    headers.set('Referrer-Policy', 'no-referrer');
    return new Response(shell.body, { status: shell.status, headers });
  }
  if (url.pathname === '/api/coffee' || url.pathname.startsWith('/api/coffee/results/'))
    return handleCoffee(request, env);
  if (url.pathname.startsWith('/api/tip/')) return handleTip(request, env);
  if (url.pathname.startsWith('/api/auth/')) return handleAuth(request, env);
  if (url.pathname === pollEventsPath) return collectPoll(request, env);
  if (url.pathname === pollReviewPath) return reviewPolls(request, env);
  if (url.pathname === '/api/nda' || url.pathname.startsWith('/api/nda/'))
    return handleNda(request, env);
  if (url.pathname.startsWith('/api/comments/'))
    return handleComments(request, env, undefined, (promise) => ctx?.waitUntil(promise));
  if (url.pathname.startsWith(referralCardPath))
    return referralCardResponse(request, env.HOMEPAGE_APPLICATIONS);
  if (url.pathname === '/api/referrals' || url.pathname.startsWith('/api/referrals/'))
    return handleReferrals(request, env, undefined, (promise) => ctx?.waitUntil(promise));
  if (url.pathname === '/coffee/thanks' || url.pathname === '/coffee/cancelled')
    return tipReturnRedirect(request);
  if (url.pathname === '/api/buildometer/reports/dispatch-brief') {
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
    if (
      !env.REPORT_GENERATION_TOKEN ||
      request.headers.get('Authorization') !== 'Bearer ' + env.REPORT_GENERATION_TOKEN
    )
      return new Response('Unauthorized', { status: 401 });
    if (url.search || (await request.text()) !== '')
      return new Response('No parameters supported', { status: 400 });
    try {
      return Response.json(await dispatchScrumBrief(env), {
        headers: { 'Cache-Control': 'no-store' },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Scrum dispatch failed';
      console.error(message);
      return Response.json(
        { error: message },
        { status: 503, headers: { 'Cache-Control': 'no-store' } },
      );
    }
  }
  if (url.pathname.startsWith('/api/buildometer/reports')) {
    if (url.search) return new Response('No query parameters supported', { status: 400 });
    if (url.pathname === '/api/buildometer/reports/generate') {
      if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
      if (
        !env.REPORT_GENERATION_TOKEN ||
        request.headers.get('Authorization') !== 'Bearer ' + env.REPORT_GENERATION_TOKEN
      )
        return new Response('Unauthorized', { status: 401 });
      try {
        const result = await generateDailyReport(env);
        return Response.json(
          { id: result.report.id, date: result.report.date, existing: result.existing },
          { headers: { 'Cache-Control': 'no-store' } },
        );
      } catch {
        console.error('Daily report generation failed; retained archive unchanged.');
        return new Response('Report generation failed; previous reports retained', {
          status: 503,
        });
      }
    }
    if (request.method !== 'GET') return new Response('Method not allowed', { status: 405 });
    const match = /^\/api\/buildometer\/reports(?:\/(\d{4}-\d{2}-\d{2}))?$/.exec(url.pathname);
    if (!match) return new Response('Not found', { status: 404 });
    try {
      const archive = await readReports(env);
      const result = match[1] ? archive.reports.find((r) => r.date === match[1]) : archive;
      return result
        ? Response.json(result, {
            headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
          })
        : new Response('Report not found', { status: 404 });
    } catch {
      return new Response('Report archive unavailable', { status: 503 });
    }
  }
  return handle(request, env);
}
export default {
  async fetch(request: Request, env: Env, ctx?: WaitUntil): Promise<Response> {
    const response = await route(request, env, ctx);
    // A WebSocket upgrade (101) can't be rebuilt; nothing here serves one, but stay safe.
    if (response.status === 101) return response;
    return withSecurityHeaders(response, new URL(request.url).pathname);
  },
  async scheduled(controller: { scheduledTime: number }, env: Env): Promise<void> {
    if (!reportDue(controller.scheduledTime)) return;
    const results = await Promise.allSettled([
      (async () => {
        const result = await generateDailyReport(env, { trigger: 'scheduled' });
        console.log(
          JSON.stringify({
            operation: 'daily-dev-report',
            id: result.report.id,
            existing: result.existing,
          }),
        );
      })(),
      (async () => {
        const result = await dispatchScrumBrief(env);
        console.log(JSON.stringify({ operation: 'daily-scrum-dispatch', ...result }));
      })(),
    ]);
    for (const result of results)
      if (result.status === 'rejected')
        console.error(
          result.reason instanceof Error
            ? result.reason.message
            : 'Scheduled daily operation failed',
        );
    if (results.some((r) => r.status === 'rejected'))
      throw Error('Scheduled daily automation incomplete; prior reports/publication retained');
  },
};
