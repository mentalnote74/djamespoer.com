import type { HomeContent } from './home-content';

const loaders: Readonly<Record<string, () => Promise<{ default: HomeContent }>>> = {
  'c-k7m2': () => import('../../../content/pages/home-c-k7m2.json'),
  'c-r4v8': () => import('../../../content/pages/home-c-r4v8.json'),
  'c-t6q3': () => import('../../../content/pages/home-c-t6q3.json'),
  'c-m9x2': () => import('../../../content/pages/home-c-m9x2.json'),
  'c-p3h7': () => import('../../../content/pages/home-c-p3h7.json'),
  'c-w8n4': () => import('../../../content/pages/home-c-w8n4.json'),
};

export async function loadHomepageCampaign(id: string): Promise<HomeContent | null> {
  try {
    return (await loaders[id]()).default;
  } catch {
    // The default homepage remains available when a campaign asset cannot load.
    return null;
  }
}
