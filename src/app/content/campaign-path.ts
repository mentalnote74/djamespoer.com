export const applicationCardScriptId = 'portfolio-application-card';
export const homepageFitRetryKey = 'portfolio.home-fit-retry.v1';

const campaignIdPattern = /^c-[a-z0-9]{4,16}$/;

export function isCampaignId(value: string): boolean {
  return campaignIdPattern.test(value);
}

export function homepageCampaignId(pathname: string): string | undefined {
  const segment = pathname.replace(/^\//, '').replace(/\/$/, '');
  return isCampaignId(segment) ? segment : undefined;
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
