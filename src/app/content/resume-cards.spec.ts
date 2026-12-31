import { CANONICAL_PUBLICATIONS } from './public-pages';
import { articleCode } from './campaign-path';
import { describe, expect, it } from 'vitest';
import { AUDIENCE_ROUTES, analyticsCampaign, publishedHomepageCampaigns, roleDimensions } from './campaign-path';
import { loadHomepageCampaign } from './home-campaign-content';
import { PUBLIC_AUDIENCE_CARDS, RESUME_AUDIENCE_CARDS, PLATFORM_AUDIENCE_CARDS } from './resume-cards';
import { RESUME_VERSIONS } from './resume-versions';

describe('downloadable résumé audience cards', () => {
  it('keeps the first-paint route table in step with the lazy card copy', () => {
    expect(AUDIENCE_ROUTES).toEqual(
      PUBLIC_AUDIENCE_CARDS.map(({ code, assetId, roleDimension }) => ({ code, assetId, roleDimension })),
    );
  });
  it('maps each download to a unique published card and return attribution', async () => {
    expect(RESUME_AUDIENCE_CARDS).toHaveLength(RESUME_VERSIONS.length);
    expect(new Set(RESUME_AUDIENCE_CARDS.map(card => card.code)).size).toBe(RESUME_VERSIONS.length);
    for (const card of RESUME_AUDIENCE_CARDS) {
      expect(publishedHomepageCampaigns).toContain(card.code);
      expect(RESUME_VERSIONS.some(v => v.assetId === card.assetId)).toBe(true);
      expect(roleDimensions[card.code]).toBe(card.roleDimension);
      const page = await loadHomepageCampaign(card.code);
      expect(page?.hasAudienceIntro).toBe(true);
      expect(page?.hasApplicationIntro).not.toBe(true);
      expect(page?.cardRoute).toBe(card.code);
      expect(page?.intro.title).toBe(card.title);
      expect(page?.intro.actions.some(action => action.href === '/resume')).toBe(true);
      expect(page?.applicationFit?.strengths).toHaveLength(card.strengths.length);
      expect(page?.applicationFit?.summary).toBe(`${card.strengths.length} ways I can contribute right away`);
      const fromPdf = new URL('https://djamespoer.com/' + card.code + '?utm_source=resume_library&utm_medium=resume_download&utm_campaign=resume_variant&utm_content=wrong&private=never');
      expect(analyticsCampaign(fromPdf)).toBe('?campaign=' + card.code);
      expect(analyticsCampaign(new URL('https://djamespoer.com/' + card.code))).toBe('?campaign=' + card.code);
    }
  });
  it('publishes each platform card with a stable clean opaque route without application IDs', async () => {
    expect(PLATFORM_AUDIENCE_CARDS).toHaveLength(6);
    const codes = [...RESUME_AUDIENCE_CARDS, ...PLATFORM_AUDIENCE_CARDS].map(c => c.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const card of PLATFORM_AUDIENCE_CARDS) {
      expect(publishedHomepageCampaigns).toContain(card.code);
      const page = await loadHomepageCampaign(card.code);
      expect(page?.hasAudienceIntro).toBe(true);
      expect(page?.hasApplicationIntro).not.toBe(true);
      expect(page?.intro.title).toBe(card.title);
      expect(page?.cardRoute).toBe(card.code);
      expect(page?.applicationFit?.strengths).toHaveLength(6);
      expect(page?.intro.actions.some(action => action.href === '/resume')).toBe(true);
      expect(analyticsCampaign(new URL('https://djamespoer.com/' + card.code))).toBe('?campaign=' + card.code);
    }
  });
  it('preserves existing role and employer behavior', async () => {
    const existingRole = await loadHomepageCampaign('c-k7m2');
    expect(existingRole?.hasAudienceIntro).not.toBe(true);
    expect(analyticsCampaign(new URL('https://djamespoer.com/c-example?utm_source=dottie&utm_medium=resume&utm_campaign=job-search&utm_content=private'))).toBe('');
  });
});

it('registers every published article for LinkedIn sharing', () => {
  for (const article of CANONICAL_PUBLICATIONS) expect(articleCode(article.slug, '7k')).toBeDefined();
});
