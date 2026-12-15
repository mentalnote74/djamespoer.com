import { isPlatformBrowser } from '@angular/common';
import { DOCUMENT, inject, PLATFORM_ID } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import {
  campaignDestination,
  homepageCampaignId,
  localCampaignHref,
  publishedHomepageCampaigns,
} from '../content/campaign-path';

export const carryCampaignNavigation: CanActivateFn = (_route, state) => {
  const router = inject(Router);
  const browser = inject(DOCUMENT).defaultView;
  const navigation = router.currentNavigation();
  if (!isPlatformBrowser(inject(PLATFORM_ID)) || !browser || navigation?.trigger !== 'imperative')
    return true;

  const source = new URL(browser.location.href);
  const requested = new URL(state.url, source);
  const destination = campaignDestination(source, new URL(requested));
  const href = localCampaignHref(destination);
  const code = homepageCampaignId(destination.pathname);
  // The personalized HTML is fetched from the live registry on a document request.
  if (code && !publishedHomepageCampaigns.includes(code) && requested.pathname === '/') {
    browser.location.assign(href);
    return false;
  }
  return href === state.url ? true : router.parseUrl(href);
};
