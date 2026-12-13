const campaignIdPattern = /^c-[a-z0-9]{4,16}$/;

export function isCampaignId(value: string): boolean {
  return campaignIdPattern.test(value);
}

export function homepageCampaignId(pathname: string): string | undefined {
  const segment = pathname.replace(/^\//, '').replace(/\/$/, '');
  return isCampaignId(segment) ? segment : undefined;
}
