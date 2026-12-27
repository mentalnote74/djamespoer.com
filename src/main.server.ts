import { BootstrapContext, bootstrapApplication } from '@angular/platform-browser';
import { mergeApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes, RenderMode } from '@angular/ssr';
import { App } from './app/app';
import journal from '../public/data/product-journal.json';
import { PRERENDER_JOURNAL } from './app/components/daily-scrum-brief/journal.model';
import { appConfig } from './app/app.config';
import { routedHomepageCampaigns } from './app/content/campaign-path';
import { PUBLIC_PAGES } from './app/content/public-pages';
import { JOURNAL_DATES } from './app/generated/journal-routes';

import agencies from '../content/pages/recruiters.json';
import { RECRUITER_LOOKUP } from './app/components/recruiters/recruiter-lookup';
import type { RecruiterPage } from './app/components/recruiters/recruiters';

// Prebuild validates each reviewed record. Keep approval metadata out of the document.
type AgencyRecord = RecruiterPage & { code: string; revision: number; approval: string };
const recruiterPages = new Map<string, RecruiterPage>();
for (const { code, revision, approval, ...page } of agencies as readonly AgencyRecord[]) {
  recruiterPages.set(code, page);
}

const config = mergeApplicationConfig(appConfig, {
  providers: [
    { provide: RECRUITER_LOOKUP, useValue: (code: string) => recruiterPages.get(code) },
    { provide: PRERENDER_JOURNAL, useValue: journal },
    provideServerRendering(
      withRoutes([
        { path: 'recruiters', renderMode: RenderMode.Prerender },
        {
          path: 'recruiters/:code',
          renderMode: RenderMode.Prerender,
          getPrerenderParams: async () => Array.from(recruiterPages.keys(), code => ({ code })),
        },
        ...PUBLIC_PAGES.map(({ path }) => ({ path, renderMode: RenderMode.Prerender as const })),
        ...routedHomepageCampaigns.map((path) => ({ path, renderMode: RenderMode.Prerender as const })),
        // SCRUM-252: sign-in pages ship their signed-out state in the HTML; no footer jump.
        ...['sign-in', 'sign-in/link', 'account', 'nda/received'].map((path) => ({
          path,
          renderMode: RenderMode.Prerender as const,
        })),
        {
          path: 'product-journal/:date',
          renderMode: RenderMode.Prerender,
          getPrerenderParams: async () => {
            return JOURNAL_DATES.map((date) => ({ date }));
          },
        },
        { path: '**', renderMode: RenderMode.Client },
      ]),
    ),
  ],
});
export default (context: BootstrapContext) => bootstrapApplication(App, config, context);
