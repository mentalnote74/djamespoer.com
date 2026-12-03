// SCRUM-233: Google PageSpeed Insights runs Lighthouse for both sites, in parallel, on Google's
// machines. SCRUM-215's in-Worker Lighthouse (Cloudflare Browser Run) cannot finish a performance
// audit of real pages, so it is retired. Google fetches the visitor's site; this Worker never
// does, so it is not an SSRF primitive.
import type { ReportBucket } from '../buildometer/daily-report';
import {
  COFFEE_CATEGORIES,
  COFFEE_SELF_URL,
  isSelfHost,
  matchingCoffeeTests,
  normalizeSiteUrl,
  parseTests,
  type CoffeeCategory,
  type CoffeeErrorType,
  type CoffeeResponse,
  type CoffeeSite,
  type CoffeeStrategy,
  type CoffeeTest,
} from '../../src/app/features/coffee/coffee-contract';

export interface CoffeeEnv {
  /** Worker secret: `npx wrangler secret put PAGESPEED_API_KEY`. */
  PAGESPEED_API_KEY?: string;
  DAILY_REPORTS?: ReportBucket;
  COFFEE_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> };
}
export interface CoffeeDeps {
  fetch: typeof fetch;
  /** One PSI call. PSI's own ceiling is about 120 s; the drawer gives up at 130 s. */
  timeoutMs: number;
  /** A failure faster than this is retried once; a slow one would outlive the drawer. */
  retryWithinMs: number;
}

const PSI = 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed';
const METRICS = [
  'first-contentful-paint',
  'largest-contentful-paint',
  'total-blocking-time',
  'cumulative-layout-shift',
  'speed-index',
];
type ScanError = 'unreachable' | 'timeout' | 'psi_down';
class CoffeeError extends Error {
  constructor(readonly type: ScanError) {
    super(type);
  }
}

/** Distinguish a page Lighthouse could not load from Google being slow or unavailable. */
function psiFailure(status: number, message: string): ScanError {
  if (
    [408, 504, 524].includes(status) ||
    /TIMEOUT|PAGE_HUNG|deadline exceeded|timed out/i.test(message)
  )
    return 'timeout';
  if (
    status !== 429 &&
    /(?:FAILED_|ERRORED_|INSECURE_)?DOCUMENT_REQUEST|DNS_FAILURE|NO_FCP|NOT_HTML|INVALID_URL|unable to (?:reliably )?load/i.test(
      message,
    )
  )
    return 'unreachable';
  return 'psi_down';
}

/** One structured line per PSI call for `wrangler tail`. Never the key. */
function log(fields: Record<string, unknown>): void {
  console.log(JSON.stringify({ event: 'coffee_psi', ...fields }));
}

type Lhr = {
  runtimeError?: { code?: string; message?: string };
  categories?: Record<string, { score?: unknown }>;
  audits?: Record<string, { score?: unknown; numericValue?: unknown }>;
  configSettings?: Record<string, unknown>;
  environment?: { hostUserAgent?: string };
  lighthouseVersion?: string;
  fetchTime?: string;
};

/** The four scores plus the run metadata the verdict needs to prove a fair match. */
export function parsePsi(body: unknown, url: string, strategy: CoffeeStrategy): CoffeeTest {
  const lhr = (body as { lighthouseResult?: Lhr } | null)?.lighthouseResult;
  if (!lhr) throw new CoffeeError('psi_down');
  if (lhr.runtimeError?.code)
    throw new CoffeeError(
      psiFailure(0, lhr.runtimeError.code + ' ' + (lhr.runtimeError.message ?? '')),
    );
  const scores = {} as Record<CoffeeCategory, number>;
  for (const category of COFFEE_CATEGORIES) {
    const score = lhr.categories?.[category.psi]?.score;
    // A null category score means Lighthouse could not audit the page.
    if (typeof score !== 'number' || !Number.isFinite(score)) throw new CoffeeError('psi_down');
    scores[category.id] = Math.max(0, Math.min(100, Math.round(score * 100)));
  }
  const settings = lhr.configSettings ?? {};
  const audits = lhr.audits ?? {};
  const fetched = Date.parse(lhr.fetchTime ?? '');
  return {
    scores,
    fetchedAt: new Date(Number.isNaN(fetched) ? Date.now() : fetched).toISOString(),
    lighthouseVersion: lhr.lighthouseVersion,
    // Major version only: Google rolls Chrome builds gradually across its fleet.
    chromeVersion: /Chrome\/(\d+)/.exec(lhr.environment?.hostUserAgent ?? '')?.[0],
    formFactor: settings['formFactor'] === strategy ? strategy : undefined,
    locale: typeof settings['locale'] === 'string' ? settings['locale'] : undefined,
    settingsKey: JSON.stringify(
      ['formFactor', 'throttlingMethod', 'throttling', 'screenEmulation', 'emulatedUserAgent'].map(
        (key) => settings[key] ?? null,
      ),
    ),
    failedAudits: Object.entries(audits)
      .filter(([, audit]) => typeof audit.score === 'number' && audit.score < 1)
      .map(([id]) => id),
    metrics: Object.fromEntries(
      METRICS.map((id) => {
        const value = audits[id]?.numericValue;
        return [id, typeof value === 'number' ? value : null];
      }),
    ),
    reportUrl:
      'https://pagespeed.web.dev/analysis?url=' + encodeURIComponent(url) + '&form_factor=' + strategy,
  };
}

async function runPsi(
  url: string,
  strategy: CoffeeStrategy,
  env: CoffeeEnv,
  deps: CoffeeDeps,
): Promise<CoffeeTest> {
  const query = new URLSearchParams({ url, strategy, locale: 'en-US' });
  for (const category of COFFEE_CATEGORIES) query.append('category', category.psi);
  if (env.PAGESPEED_API_KEY) query.set('key', env.PAGESPEED_API_KEY);
  const started = Date.now();
  for (let attempt = 1; ; attempt++) {
    const at = Date.now();
    const note = (fields: Record<string, unknown>) =>
      log({ url, strategy, attempt, ms: Date.now() - at, ...fields });
    try {
      let response: Response;
      try {
        response = await deps.fetch(PSI + '?' + query, {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(deps.timeoutMs),
        });
      } catch (error) {
        const name = error instanceof Error ? error.name : 'Error';
        note({ outcome: 'fetch_failed', error: name });
        throw new CoffeeError(name === 'TimeoutError' ? 'timeout' : 'psi_down');
      }
      const body = (await response.json().catch(() => null)) as {
        error?: { message?: unknown };
        lighthouseResult?: Lhr;
      } | null;
      if (!response.ok) {
        const message = String(body?.error?.message ?? '');
        note({ outcome: 'http_error', status: response.status, message: message.slice(0, 300) });
        throw new CoffeeError(psiFailure(response.status, message));
      }
      try {
        const run = parsePsi(body, url, strategy);
        note({ outcome: 'ok', scores: run.scores });
        return run;
      } catch (error) {
        const runtime = body?.lighthouseResult?.runtimeError;
        note({
          outcome: 'lighthouse_failed',
          runtimeError: runtime?.code,
          message: String(runtime?.message ?? '').slice(0, 300),
        });
        throw error;
      }
    } catch (error) {
      const type = error instanceof CoffeeError ? error.type : 'psi_down';
      // An unreachable page will not load on a second try; a fast Google hiccup often does.
      if (attempt === 1 && type === 'psi_down' && Date.now() - started < deps.retryWithinMs)
        continue;
      throw new CoffeeError(type);
    }
  }
}

async function scanSite(
  url: string,
  host: string,
  test: CoffeeStrategy,
  env: CoffeeEnv,
  deps: CoffeeDeps,
): Promise<CoffeeSite> {
  const run = await runPsi(url, test, env, deps);
  return { url, host, mobile: null, desktop: null, [test]: run };
}

export async function handleCoffee(
  request: Request,
  env: CoffeeEnv,
  deps: CoffeeDeps = {
    fetch: (input, init) => fetch(input, init),
    timeoutMs: 120000,
    retryWithinMs: 40000,
  },
): Promise<Response> {
  const json = (body: unknown, status = 200) =>
    Response.json(body, {
      status,
      headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
    });
  const failure = (error: CoffeeErrorType, status: number) => json({ error }, status);
  const report = /^\/api\/coffee\/results\/([0-9a-f-]{36})$/.exec(new URL(request.url).pathname);
  if (report) {
    if (request.method !== 'GET') return failure('invalid_url', 405);
    const saved = await env.DAILY_REPORTS?.get('coffee-results/' + report[1] + '.json');
    return saved ? json(await saved.json()) : failure('invalid_url', 404);
  }
  if (request.method !== 'POST') return failure('invalid_url', 405);
  // The proxy spends James's PSI quota, so only this site's own pages may call it.
  if (request.headers.get('Origin') !== new URL(request.url).origin)
    return failure('invalid_url', 403);
  if (!request.headers.get('Content-Type')?.startsWith('application/json'))
    return failure('invalid_url', 415);
  const raw = await request.text();
  if (raw.length > 4096) return failure('invalid_url', 413);
  let body: { url?: unknown; mode?: unknown; tests?: unknown } | null;
  try {
    body = JSON.parse(raw);
  } catch {
    return failure('invalid_url', 400);
  }
  if (!body || typeof body !== 'object') return failure('invalid_url', 400);
  const parsed = body.mode === 'solo' ? null : normalizeSiteUrl(body.url);
  if (parsed && !parsed.ok) return failure('invalid_url', 400);
  const tests = parseTests(body.tests);
  if (tests.length !== 1) return failure('invalid_url', 400);
  const test = tests[0];
  if (
    env.COFFEE_LIMITER &&
    !(
      await env.COFFEE_LIMITER.limit({
        key: 'coffee:' + (request.headers.get('CF-Connecting-IP') ?? 'unknown'),
      })
    ).success
  )
    return failure('rate_limited', 429);

  // djamespoer.com entered as the visitor's site is the solo scan, not a self-match.
  const target = parsed?.ok && !isSelfHost(parsed.host) ? parsed : null;
  const [visitor, james] = await Promise.allSettled([
    target ? scanSite(target.url, target.host, test, env, deps) : Promise.resolve(null),
    scanSite(COFFEE_SELF_URL, 'djamespoer.com', test, env, deps),
  ]);
  const errorOf = (outcome: PromiseSettledResult<unknown>): ScanError =>
    outcome.status === 'rejected' && outcome.reason instanceof CoffeeError
      ? outcome.reason.type
      : 'psi_down';
  const result: CoffeeResponse = {
    mode: target ? 'challenge' : 'solo',
    tests,
    visitor: visitor.status === 'fulfilled' ? visitor.value : null,
    james: james.status === 'fulfilled' ? james.value : null,
  };
  if (!result.visitor && !result.james) {
    const type = target ? errorOf(visitor) : errorOf(james);
    return failure(type, type === 'unreachable' ? 422 : type === 'timeout' ? 504 : 503);
  }
  // A failed visitor scan keeps the independent successful djamespoer.com run, and vice versa.
  if (target && !result.visitor) result.error = errorOf(visitor);
  else if (!result.james) result.error = 'self_failed';
  result.comparable =
    result.mode === 'solo'
      ? !!result.james
      : !!(
          result.visitor &&
          result.james &&
          matchingCoffeeTests(result.visitor, result.james, tests)
        );
  if (result.mode === 'challenge' && result.visitor && result.james && !result.comparable)
    result.error = 'test_mismatch';
  if (env.DAILY_REPORTS) {
    const reportId = crypto.randomUUID();
    for (const side of ['visitor', 'james'] as const) {
      const run = result[side]?.[test];
      if (run) run.reportUrl = '/api/coffee/results/' + reportId;
    }
    await env.DAILY_REPORTS.put('coffee-results/' + reportId + '.json', JSON.stringify(result), {
      onlyIf: { etagDoesNotMatch: '*' },
      httpMetadata: { contentType: 'application/json' },
    });
  }
  return json(result);
}
