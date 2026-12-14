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
