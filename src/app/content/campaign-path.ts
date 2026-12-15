export const applicationCardScriptId = 'portfolio-application-card';
export const homepageFitRetryKey = 'portfolio.home-fit-retry.v1';

export const campaignIdPattern = /^c-[a-z0-9]{4,16}$/;
export const campaignParameter = 'campaign';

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
