import defaultHome from '../../../content/pages/home.json';
import campaignCatalog from '../../../content/pages/home-campaigns.json';
import { isCampaignId } from './campaign-path';

export type HomeInline = string | { tag: string; href?: string; children: string[] };

type HomeContent = Omit<typeof defaultHome, 'intro'> & {
  intro: Omit<typeof defaultHome.intro, 'portrait'> & {
    portrait: { src: string; width: number; height: number; alt: string } | null;
  };
};

const campaigns: Record<string, HomeContent> = campaignCatalog;

export const publishedHomepageCampaigns = Object.keys(campaigns).filter(isCampaignId);

export function homeContent(campaignId?: string | null): HomeContent {
  return campaignId && publishedHomepageCampaigns.includes(campaignId)
    ? campaigns[campaignId]
    : defaultHome;
}
