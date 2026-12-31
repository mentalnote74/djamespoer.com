/**
 * Résumé and platform audience routes: one opaque code per source, so a visit is
 * attributed to its source without readable tags. Only these small fields live here,
 * in the first-paint bundle; each card's copy loads from resume-cards.ts on demand.
 */
export interface AudienceRoute {
  code: string;
  assetId: string;
  roleDimension: string;
}
export const AUDIENCE_ROUTES: readonly AudienceRoute[] = [
  { code: 'c-r9fa415e8173ce98', assetId: 'front-end-engineer-v4', roleDimension: 'front-end-engineer' },
  { code: 'c-re565230d1652ecc', assetId: 'front-end-architect-v4', roleDimension: 'front-end-architect' },
  { code: 'c-r2eabd579458f0b8', assetId: 'design-engineer-v4', roleDimension: 'design-engineer' },
  { code: 'c-r5f497d886ea5a2e', assetId: 'design-systems-v4', roleDimension: 'design-systems' },
  { code: 'c-r5ab00ce14c02d6d', assetId: 'ux-engineer-v4', roleDimension: 'ux-engineer' },
  { code: 'c-r94d1e011016d0c2', assetId: 'accessibility-engineer-v4', roleDimension: 'accessibility-engineer' },
  { code: 'c-r2fae07c8ca89401', assetId: 'full-career-spectrum-v4', roleDimension: 'default' },
  { code: 'c-7b6a77cd843c956a', assetId: 'PLAT-01', roleDimension: 'default' },
  { code: 'c-049c79aa589684f0', assetId: 'PLAT-02', roleDimension: 'default' },
  { code: 'c-fd71cc28ac21f55f', assetId: 'PLAT-03', roleDimension: 'default' },
  { code: 'c-6e4317eee052b4cc', assetId: 'PLAT-04', roleDimension: 'default' },
  { code: 'c-b4e5cfb9509b39a0', assetId: 'PLAT-05', roleDimension: 'default' },
  { code: 'c-5e1409fc6edca862', assetId: 'PLAT-06', roleDimension: 'default' },
];
export function audienceRoute(code: string | undefined): AudienceRoute | undefined {
  return AUDIENCE_ROUTES.find(route => route.code === code);
}

export const applicationCardScriptId = 'portfolio-application-card';
export const homepageFitRetryKey = 'portfolio.home-fit-retry.v1';

export const campaignIdPattern = /^c-[a-z0-9]{4,16}$/;
export const campaignParameter = 'campaign';
export const roleDimensions: Readonly<Record<string, string>> = {
  'c-k7m2': 'front-end-engineer',
  'c-r4v8': 'front-end-architect',
  'c-t6q3': 'design-engineer',
  'c-m9x2': 'design-systems',
  'c-p3h7': 'ux-engineer',
  'c-w8n4': 'accessibility-engineer',
  ...Object.fromEntries(AUDIENCE_ROUTES.map(route => [route.code, route.roleDimension])),
};

/** Keep browser navigation tags intact and project application visits onto coarse GA dimensions. */
export function analyticsCampaign(url: URL, entryQuery = ''): string {
  const input = new URLSearchParams(url.search || entryQuery);
  const source = input.get('utm_source') ?? '';
  // A dedicated public opaque route is the only attribution identifier. The
  // tracker maps it to its source/asset; no human-readable tags enter a public link.
  const code = campaignCode(url);
  const audience = audienceRoute(code);
  if (audience) return '?utm_content=' + audience.code;
  if (!code && !['dottie', 'resume-direct'].includes(source) &&
      !/^job[-_]search$|^daily_job_dredge$/.test(input.get('utm_campaign') ?? '')) {
    return campaignQuery(url.search) || campaignQuery(entryQuery);
  }
  const output = new URLSearchParams();
  if (['dottie', 'resume-direct'].includes(source)) output.set('utm_source', source);
  const medium = input.get('utm_medium') ?? '';
  if (['email', 'resume', 'resume_download', 'job_application'].includes(medium))
    output.set('utm_medium', medium);
  if (input.has('utm_campaign')) output.set('utm_campaign', 'job-search');
  // An inner page tagged with a public role code has no role homepage view to record it.
  if (!output.size && code && !homepageCampaignId(url.pathname) && publishedHomepageCampaigns.includes(code))
    output.set('utm_content', code);
  return output.size ? '?' + output.toString() : '';
}

export function isCampaignId(value: string): boolean {
  return campaignIdPattern.test(value);
}

export function homepageCampaignId(pathname: string): string | undefined {
  const segment = pathname.replace(/^\//, '').replace(/\/$/, '');
  return isCampaignId(segment) ? segment : undefined;
}

export function campaignQuery(search: string): string {
  const input = new URLSearchParams(search);
  const output = new URLSearchParams();
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']) {
    const value = input.get(key);
    if (value && /^[a-zA-Z0-9_.-]{1,80}$/.test(value)) output.set(key, value);
  }
  return output.size ? '?' + output.toString() : '';
}

export function campaignCode(url: URL): string | undefined {
  const queryCode = url.searchParams.get(campaignParameter);
  return homepageCampaignId(url.pathname) ??
    (queryCode && isCampaignId(queryCode) ? queryCode : undefined);
}

export function campaignDestination(source: URL, destination: URL): URL {
  if (source.origin !== destination.origin ||
      /^\/(?:api|assets|account|sign-in|thingamajob\/brief)(?:\/|$)/.test(destination.pathname) ||
      /\.[\w]+$/.test(destination.pathname)) return destination;

  const currentCode = campaignCode(source);
  const destinationCode = campaignCode(destination);
  if (destinationCode && destinationCode !== currentCode) return destination;

  if (currentCode && destination.pathname === '/') destination.pathname = '/' + currentCode;
  if (currentCode && !homepageCampaignId(destination.pathname)) {
    destination.searchParams.set(campaignParameter, currentCode);
  }

  for (const [key, value] of new URLSearchParams(campaignQuery(source.search))) {
    if (!destination.searchParams.has(key)) destination.searchParams.set(key, value);
  }
  return destination;
}

export function localCampaignHref(url: URL): string {
  return url.pathname + url.search + url.hash;
}

/** The general portfolio code, for a résumé that has no application or version code of its own. */
export const generalCampaignCode = 'c-r2fae07c8ca89401';

export const publishedHomepageCampaigns: readonly string[] = [
  'c-k7m2',
  'c-r4v8',
  'c-t6q3',
  'c-m9x2',
  'c-p3h7',
  'c-w8n4',
  ...AUDIENCE_ROUTES.map(route => route.code),
];

/** The six public role homepages. These are the campaign pages search engines should list. */
const rolePages: readonly string[] = publishedHomepageCampaigns.filter(code => !audienceRoute(code));

/** Canonical for links without a specific role. Lighthouse rejects the site root as a canonical. */
const generalRolePage = 'c-p3h7';

/** The public role page that a role, résumé, platform or employer link counts toward. */
export function homepageCanonicalPath(view?: string | null): string {
  const role = view ? roleDimensions[view] : undefined;
  return '/' + (rolePages.find(code => roleDimensions[code] === role) ?? generalRolePage);
}

/** Where a visit that lands on a tagged inner page asks for its application's reporting key. */
export const applicationKeyPath = '/api/applications/key/';

/** Where the app reads a referral card's record. The page itself carries only the card's code. */
export const referralCardPath = '/api/referrals/card/';

/** Reserved application routes serve a public role page while the intro is in review. */
export const homepageApplicationFallbacks: Readonly<Partial<Record<string, string>>> = {
  'c-35inyt8iiu2f': 'c-k7m2',
};

export const routedHomepageCampaigns = [
  ...publishedHomepageCampaigns,
  ...Object.keys(homepageApplicationFallbacks),
];
