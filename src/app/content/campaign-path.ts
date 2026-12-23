import { RESUME_AUDIENCE_CARDS, resumeAudienceCard } from './resume-cards';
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
  ...Object.fromEntries(RESUME_AUDIENCE_CARDS.map(card => [card.code, card.roleDimension])),
};

/** Keep browser navigation tags intact and project application visits onto coarse GA dimensions. */
export function analyticsCampaign(url: URL, entryQuery = ''): string {
  const input = new URLSearchParams(url.search || entryQuery);
  const source = input.get('utm_source') ?? '';
  // A public version route retains attribution even if a referrer strips UTMs.
  // Only known non-identifying version labels leave this branch. Never infer source/medium.
  const resume = resumeAudienceCard(homepageCampaignId(url.pathname));
  if (resume) {
    const output = new URLSearchParams();
    if (source === 'resume_library') output.set('utm_source', source);
    if (input.get('utm_medium') === 'resume_download') output.set('utm_medium', 'resume_download');
    if (input.get('utm_campaign') === 'resume_variant') output.set('utm_campaign', 'resume_variant');
    output.set('utm_content', resume.assetId);
    return '?' + output.toString();
  }
  if (!campaignCode(url) && !['dottie', 'resume-direct'].includes(source) &&
      !/^job[-_]search$|^daily_job_dredge$/.test(input.get('utm_campaign') ?? '')) {
    return campaignQuery(url.search) || campaignQuery(entryQuery);
  }
  const output = new URLSearchParams();
  if (['dottie', 'resume-direct'].includes(source)) output.set('utm_source', source);
  const medium = input.get('utm_medium') ?? '';
  if (['email', 'resume', 'resume_download', 'job_application'].includes(medium))
    output.set('utm_medium', medium);
  if (input.has('utm_campaign')) output.set('utm_campaign', 'job-search');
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

export const publishedHomepageCampaigns: readonly string[] = [
  'c-k7m2',
  'c-r4v8',
  'c-t6q3',
  'c-m9x2',
  'c-p3h7',
  'c-w8n4',
  ...RESUME_AUDIENCE_CARDS.map(card => card.code),
];

/** The role homepage is the catchall for applications using that role. */
export function homepageCanonicalPath(role?: string | null): string {
  return role && publishedHomepageCampaigns.includes(role) ? '/' + role : '/';
}

/** Reserved application routes serve a public role page while the intro is in review. */
export const homepageApplicationFallbacks: Readonly<Partial<Record<string, string>>> = {
  'c-35inyt8iiu2f': 'c-k7m2',
};

export const routedHomepageCampaigns = [
  ...publishedHomepageCampaigns,
  ...Object.keys(homepageApplicationFallbacks),
];
