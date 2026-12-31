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

// Permanent article identities. Keep the ID when a title changes or an article is unlisted.
export const articleIds: Readonly<Record<string, string>> = {
  'reading-is-hard-apparently': '7364e38c0661b',
  'speedreader': '042c656675fd4',
  'flex': '3daf276e099b2',
  'the-tyranny-of-good-enough': 'c2079e4a7d488',
  'please-pass-the-bottleneck': 'e3a736ceb5b7c',
  'how-do-i-make-it-to-the-top-of-the-stack': '126b47138014b',
  'honey-should-i-add-bot-herder-to-my-resume': 'b274ebf674b36',
  'like-a-big-dumb-bass': '752e829af15ea',
  'the-difference-between-good-and-good-enough': '0848ac7e0dca2',
  'software-development-is-never-done': '2cefe89e1d4cf',
};
export const shareChannels: Readonly<Record<string, string>> = {
  '7k': 'LinkedIn', q4: 'LinkedIn post', '9v': 'X', m2: 'X post',
  '3j': 'Facebook', w8: 'Facebook post', '6p': 'Bluesky', h5: 'Bluesky post',
  c9: 'Share sheet', n7: 'Copied link',
};

export function articleCode(slug: string, channel: string): string | undefined {
  if (!Object.hasOwn(articleIds, slug) || !Object.hasOwn(shareChannels, channel)) return undefined;
  return 'c-s' + articleIds[slug] + channel;
}

export function sourceLabel(code: string): string | undefined {
  const article = Object.keys(articleIds).find(slug => articleCode(slug, code.slice(-2)) === code);
  if (article) return shareChannels[code.slice(-2)] + ' · ' + article;
  const pdf = /^c-t([wbd])[0-9a-f]{14}$/.exec(code);
  if (pdf) return 'Thingamajob · ' + ({ w: 'website', b: 'shared brief', d: 'Dottie' } as Record<string,string>)[pdf[1]];
  return audienceRoute(code)?.assetId ?? (publishedHomepageCampaigns.includes(code) ? roleDimensions[code] : undefined);
}

/** Only public source codes may appear in analytics. Private cards use their reporting key. */
export function analyticsCampaign(url: URL): string {
  const code = campaignCode(url);
  return code && sourceLabel(code) ? '?campaign=' + code : '';
}

export function isCampaignId(value: string): boolean {
  return campaignIdPattern.test(value);
}

export function homepageCampaignId(pathname: string): string | undefined {
  const segment = pathname.replace(/^\//, '').replace(/\/$/, '');
  return isCampaignId(segment) ? segment : undefined;
}

export function campaignCode(url: URL): string | undefined {
  const queryCode = url.searchParams.get(campaignParameter);
  return homepageCampaignId(url.pathname) ??
    (queryCode && isCampaignId(queryCode) ? queryCode :
      articleCode(/^\/(?:blognostisphere|case-studies)\/([a-z0-9-]+)\/?$/.exec(url.pathname)?.[1] ?? '', url.searchParams.get('r') ?? ''));
}

export function campaignDestination(source: URL, destination: URL): URL {
  if (source.origin !== destination.origin) return destination;
  for (const key of Array.from(destination.searchParams.keys())) {
    if (/^utm_/i.test(key)) destination.searchParams.delete(key);
  }
  if (articleCode(destination.pathname.split('/')[2] ?? '', destination.searchParams.get('r') ?? '')) {
    const code = campaignCode(destination);
    if (code) destination.searchParams.set(campaignParameter, code);
    destination.searchParams.delete('r');
  }
  if (
      /^\/(?:api|assets|account|sign-in|thingamajob\/brief)(?:\/|$)/.test(destination.pathname) ||
      /\.[\w]+$/.test(destination.pathname)) return destination;

  const currentCode = campaignCode(source);
  const destinationCode = campaignCode(destination);
  if (destinationCode && destinationCode !== currentCode) return destination;

  if (currentCode && destination.pathname === '/') destination.pathname = '/' + currentCode;
  if (currentCode && !homepageCampaignId(destination.pathname)) {
    destination.searchParams.set(campaignParameter, currentCode);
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
