import {
  applicationCardScriptId,
  applicationRecordMaxBytes,
  parseApplicationHomepage,
} from '../../src/app/content/application-intro';

import { SITE_ORIGIN } from '../../src/app/content/public-pages';
import { homepageApplicationFallbacks, publishedHomepageCampaigns } from '../../src/app/content/campaign-path';

export interface ApplicationHomepageBucket {
  get(key: string): Promise<{ size: number; text(): Promise<string> } | null>;
}

export async function applicationHomepageResponse(
  request: Request,
  code: string,
  assets: { fetch(request: Request): Promise<Response> },
  bucket?: ApplicationHomepageBucket,
): Promise<Response | null> {
  if (!bucket || publishedHomepageCampaigns.includes(code)) return null;
  try {
    const object = await bucket.get(code + '.json');
    if (!object || object.size > applicationRecordMaxBytes) return null;
    const page = parseApplicationHomepage(JSON.parse(await object.text()), code);
    if (!page || (page.intro === null && !page.sections && homepageApplicationFallbacks[code] === page.fallback)) return null;
    const shell = await assets.fetch(new Request(new URL('/index.csr', request.url), {
      method: request.method,
    }));
    if (!shell.ok) return null;
    const headers = new Headers(shell.headers);
    for (const name of ['Content-Length', 'Content-Encoding', 'ETag', 'Last-Modified']) {
      headers.delete(name);
    }
    headers.set('Cache-Control', 'no-store');
    headers.delete('X-Robots-Tag');
    const canonical = SITE_ORIGIN + '/';
    if (request.method === 'HEAD') return new Response(null, { headers });
    const html = await shell.text();
    if (!html.includes('<head>')) return null;
    const json = JSON.stringify(page).replaceAll('<', '\\u003c');
    // This route needs Angular for its first paint. Restore normal fetch priority
    // for the bootstrap and its compiler-generated JS dependencies.
    const withCard = html
      .replace(/(<script src="main-[\w-]+\.js" type="module"|<link rel="modulepreload" href="[\w-]+\.js") fetchpriority="low">/g, '$1>')
      .replace(/<meta\b[^>]*name="robots"[^>]*>/, '<meta name="robots" content="index, follow">')
      .replace(/<link\b[^>]*rel="canonical"[^>]*>/g, '')
      .replace('<head>', '<head><link rel="canonical" href="' + canonical + '"><script type="application/json" id="' + applicationCardScriptId + '" data-code="' + code + '">' + json + '</script>');
    return new Response(withCard, { headers });
  } catch {
    return null;
  }
}
