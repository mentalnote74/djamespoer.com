export const placeLabel = (location, workplace) =>
  workplace && !/unspecified/i.test(workplace)
    ? (location || '') + ' [' + workplace + ']'
    : location;
const CLOSED_TEXT =
  /no longer (open|available|accepting)|job (is )?not found|position has been filled|this job (has )?(expired|closed)|job you are looking for is no longer/i;
export const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (compatible; djamespoer-hunt/1.0; +https://djamespoer.com)',
  Accept: 'text/html,application/json',
};
export function htmlToText(html) {
  return html
    .replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>|<\/(p|li|h[1-6]|div|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&rsquo;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

export async function request(url, init = {}) {
  const r = await fetch(url, {
    ...init,
    headers: { ...HEADERS, ...init.headers },
    signal: AbortSignal.timeout(20000),
  });
  if ([401, 403, 429, 999].includes(r.status)) return r;
  if (/\/(login|signin|sign-in|authwall)([/?#]|$)/i.test(r.url))
    return new Response(null, { status: 403 });
  if (r.status !== 204 && !r.headers.get('content-type')?.includes('json')) {
    const html = await r.clone().text();
    if (
      /<input[^>]+type=["']?password|<title[^>]*>[^<]*(sign in|log in|access denied|captcha)|sign in to (view|continue)|verify you are human/i.test(
        html,
      )
    )
      return new Response(null, { status: 403 });
  }
  return r;
}
export function retry(http) {
  return !http || [401, 403, 429, 999].includes(http) || http >= 500;
}
export async function checkPage(url) {
  const r = await request(url, { headers: HEADERS, redirect: 'follow' });
  const html = r.status < 500 ? await r.text() : '';
  const text = htmlToText(html);
  const title = (html.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1]?.trim();
  const closed =
    r.status === 404 ||
    r.status === 410 ||
    /[?&]error=true/.test(r.url) ||
    CLOSED_TEXT.test(text.slice(0, 4000));
  const blocked = retry(r.status);
  return {
    open: blocked ? null : closed ? 0 : r.ok && text ? 1 : null,
    http: r.status,
    title,
    final: r.url,
    text,
  };
}
export const getJson = async (url, init = {}) => {
  const r = await request(url, {
    ...init,
    headers: { ...HEADERS, Accept: 'application/json', ...(init.headers || {}) },
    signal: AbortSignal.timeout(20000),
  });
  return { http: r.status, data: r.ok ? await r.json() : null };
};
export const getText = async (url) => {
  const r = await request(url, { headers: HEADERS, signal: AbortSignal.timeout(20000) });
  return { http: r.status, body: r.ok ? await r.text() : '' };
};

export function pageId(url) {
  const u = new URL(url);
  return u.origin + u.pathname.replace(/\/$/, '');
}
