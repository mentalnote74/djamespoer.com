import { isCampaignId, routedHomepageCampaigns } from './content/campaign-path';
import { loadHomepageCampaign } from './content/home-campaign-content';
import { DOCUMENT, inject } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { ARTICLE_LOADERS } from './content/generated-articles/loaders';
import { type ActivatedRouteSnapshot, Route, Routes, UrlSegment } from '@angular/router';
import { PUBLIC_PAGES, SPEEDREADER_CASE_STUDY } from './content/public-pages';
import { ARTICLES } from './content/articles';
import { destinationSlides } from './content/portfolio-slides';
import { NOT_FOUND } from './content/not-found';

const loadProofPage = () =>
  import('./components/proof-page/proof-page').then(({ ProofPage }) => ProofPage);

const createProofRoute = (path: string, heading: string): Route => ({
  path,
  title: `${heading} | D. James Poer`,
  data: {
    heading,
    description: `${heading} proof-of-value page for D. James Poer. Portfolio evidence will be added in a future content phase.`,
    ...(path === 'creative'
      ? {
          description:
            'Creative perspective: concept development, visual design, interaction, experimentation and production discipline.',
        }
      : {}),
  },
  ...(path === 'engineering'
    ? {
        data: {
          heading,
          composition: 'engineering',
          description:
            'Engineering perspective: Angular architecture, reusable components, accessibility, testing, performance and production delivery.',
        },
        resolve: {
          content: () =>
            import('./components/proof-page/engineering.content').then(
              ({ ENGINEERING_CONTENT }) => ENGINEERING_CONTENT,
            ),
        },
      }
    : {}),
  ...(path === 'ux-product'
    ? {
        data: {
          heading,
          composition: 'ux',
          description:
            'UX & Product perspective: user research, usability testing, workflow design, accessibility and iterative product delivery.',
        },
        resolve: {
          content: () =>
            import('./components/proof-page/ux-product.content').then(
              ({ UX_PRODUCT_CONTENT }) => UX_PRODUCT_CONTENT,
            ),
        },
      }
    : {}),
  ...(path === 'accessibility'
    ? {
        data: {
          heading,
          composition: 'accessibility',
          description:
            'Accessibility perspective: semantic HTML, Section 508, WCAG, reusable component architecture and human validation.',
        },
        resolve: {
          content: () =>
            import('./components/proof-page/accessibility.content').then(
              ({ ACCESSIBILITY_CONTENT }) => ACCESSIBILITY_CONTENT,
            ),
        },
      }
    : {}),
  ...(path === 'ai'
    ? {
        data: {
          heading,
          composition: 'ai',
          description:
            'AI & Innovation perspective: agent orchestration, human-directed product development, evidence and production verification.',
        },
        resolve: {
          content: () =>
            import('./components/proof-page/ai.content').then(({ AI_CONTENT }) => AI_CONTENT),
        },
      }
    : {}),
  ...(path === 'creative'
    ? {
        resolve: {
          content: () =>
            import('./components/proof-page/creative.content').then(
              ({ CREATIVE_CONTENT }) => CREATIVE_CONTENT,
            ),
        },
      }
    : {}),
  ...(path === 'impact'
    ? {
        data: {
          heading,
          composition: 'impact',
          description:
            'Impact perspective: lasting operational improvements, research-informed products, usable workflows and systemic accessibility solutions.',
        },
        resolve: {
          content: () =>
            import('./components/proof-page/impact.content').then(
              ({ IMPACT_CONTENT }) => IMPACT_CONTENT,
            ),
        },
      }
    : {}),
  loadComponent: loadProofPage,
});

function resolveCanonicalPublication(slug: string) {
  const sanitizer = inject(DomSanitizer);
  return ARTICLE_LOADERS[slug]().then((content) => ({
    ...content,
    // Preserve anchors only for HTML emitted by the validated canonical generator.
    publishedBody: sanitizer.bypassSecurityTrustHtml(content.body),
  }));
}

export const interiorRoutes: Routes = [
  ...['recruiters', 'recruiters/:code'].map((path): Route => ({
    path,
    title: 'For technology recruiters | D. James Poer',
    data: {
      layout: 'independent',
      canonicalPath: '/recruiters',
      robots: 'noindex, follow',
      description: 'Explore D. James Poer’s front-end engineering, design systems and accessibility experience.',
    },
    loadComponent: () => import('./components/recruiters/recruiters').then(m => m.Recruiters),
  })),
  ...(SPEEDREADER_CASE_STUDY
    ? [
        {
          path: 'case-studies/speedreader',
          resolve: { content: () => resolveCanonicalPublication('speedreader') },
          loadComponent: () =>
            import('./components/case-study/speedreader-case-study').then(
              ({ SpeedreaderCaseStudy }) => SpeedreaderCaseStudy,
            ),
        },
      ]
    : []),
  {
    path: 'consulting',
    data: { layout: 'independent' },
    loadComponent: () => import('./components/consulting/consulting').then(m => m.Consulting),
  },
  {
    path: 'case-studies/shady-white-van',
    loadComponent: () =>
      import('./components/case-study/shady-white-van').then(
        ({ ShadyWhiteVanCaseStudy }) => ShadyWhiteVanCaseStudy,
      ),
  },
  {
    path: 'blognostisphere',
    loadComponent: () =>
      import('./components/article-index/article-index').then(({ ArticleIndex }) => ArticleIndex),
  },
  ...ARTICLES.map((article): Route => ({
    path: `blognostisphere/${article.slug}`,
    resolve: { article: () => resolveCanonicalPublication(article.slug) },
    loadComponent: () => import('./components/article/article').then(({ Article }) => Article),
  })),
  {
    path: 'work',
    pathMatch: 'full' as const,
    redirectTo: '',
  },
  ...(
    [
      ['djamespoer', 'djamespoer.com'],
      ['exl', 'EXL / LifePRO'],
      ['ips', 'Indianapolis Public Schools'],
      ['tcc', 'TCC Software Solutions'],
      ['dr', 'Dreyer & Reinbold'],
    ] as const
  ).map(([path, heading]): Route => ({
    path: `work/${path}`,
    title: `${heading} | D. James Poer`,
    data: {
      description:
        path === 'exl'
          ? 'EXL work history: Senior Web Designer on LifePRO, UX, accessibility and front-end engineering.'
          : path === 'dr'
            ? 'Dreyer & Reinbold Work History: Digital Presence Coordinator, dealership websites, vendor integrations and classic-ASP intranet development, September 2011 through May 2015.'
            : path === 'ips'
              ? 'IPS Work History: customizing the existing PowerSchool environment with JavaScript, jQuery, HTML and CSS.'
              : path === 'tcc'
                ? 'TCC Work History: UX research, Ascend and Oregon delivery, corporate front-end work and Vertex Angular development, May 2015 through June 2019.'
                : `${heading} case study and supporting evidence.`,
    },
    resolve: {
      study: () =>
        path === 'exl'
          ? import('./components/case-study/exl-work.content').then(
              ({ EXL_WORK_HISTORY }) => EXL_WORK_HISTORY,
            )
          : path === 'ips'
            ? import('./components/case-study/ips-work.content').then(
                ({ IPS_WORK_HISTORY }) => IPS_WORK_HISTORY,
              )
            : path === 'tcc'
              ? import('./components/case-study/tcc-work.content').then(
                  ({ TCC_WORK_HISTORY }) => TCC_WORK_HISTORY,
                )
              : path === 'dr'
                ? import('./components/case-study/dr-work.content').then(
                    ({ DR_WORK_HISTORY }) => DR_WORK_HISTORY,
                  )
                : import('./components/case-study/case-study.content').then(
                    ({ CASE_STUDIES }) => CASE_STUDIES[path],
                  ),
    },
    loadComponent: () =>
      import('./components/case-study/case-study').then(({ CaseStudy }) => CaseStudy),
  })),
  {
    path: 'case-studies/a-to-z',
    pathMatch: 'full' as const,
    redirectTo: '/a-z',
  },
  {
    path: 'a-z',
    data: { azExperiment: true },
    resolve: {
      study: () =>
        import('./components/case-study/a-to-z.content').then(({ A_TO_Z_CASE_STUDY }) => A_TO_Z_CASE_STUDY),
    },
    loadComponent: () =>
      import('./components/case-study/case-study').then(({ CaseStudy }) => CaseStudy),
  },
  {
    path: 'case-studies/creative-town',
    title: 'Creative Town | D. James Poer',
    // SCRUM-99: hidden until Creative Town is reworked; existing links still work.
    data: { robots: 'noindex, nofollow' },
    loadComponent: () =>
      import('./components/case-study/creative-town').then(
        ({ CreativeTownCaseStudy }) => CreativeTownCaseStudy,
      ),
  },
  {
    path: 'case-studies/exl',
    title: 'EXL Case Study | D. James Poer',
    data: {
      description:
        'LifePRO case study: investigating accessibility, Angular modernization and technical debt at the right architectural layer.',
    },
    resolve: {
      study: () =>
        import('./components/case-study/exl.content').then(({ EXL_CASE_STUDY }) => EXL_CASE_STUDY),
    },
    loadComponent: () =>
      import('./components/case-study/case-study').then(({ CaseStudy }) => CaseStudy),
  },
  {
    path: 'case-studies/ips',
    title: 'IPS Case Study | D. James Poer',
    data: {
      description:
        'Translating district policy into predictable PowerSchool behavior through conditional validation and collaboration with IPS leadership.',
    },
    resolve: {
      study: () =>
        import('./components/case-study/ips.content').then(({ IPS_CASE_STUDY }) => IPS_CASE_STUDY),
    },
    loadComponent: () =>
      import('./components/case-study/case-study').then(({ CaseStudy }) => CaseStudy),
  },
  {
    path: 'case-studies/tcc',
    title: 'TCC Case Study | D. James Poer',
    data: {
      description:
        'How observing Oregon users shaped Ascend and connected research, business analysis and front-end engineering at TCC.',
    },
    resolve: {
      study: () =>
        import('./components/case-study/tcc.content').then(({ TCC_CASE_STUDY }) => TCC_CASE_STUDY),
    },
    loadComponent: () =>
      import('./components/case-study/case-study').then(({ CaseStudy }) => CaseStudy),
  },
  {
    path: 'case-studies/dr',
    title: 'Dreyer & Reinbold Case Study | D. James Poer',
    data: {
      description:
        'The 15-Minute Month End: configurable incentive rules and commission processing inside an existing classic-ASP intranet.',
    },
    resolve: {
      study: () =>
        import('./components/case-study/dr.content').then(({ DR_CASE_STUDY }) => DR_CASE_STUDY),
    },
    loadComponent: () =>
      import('./components/case-study/case-study').then(({ CaseStudy }) => CaseStudy),
  },
  {
    path: 'about',
    title: 'About | D. James Poer',
    data: { description: 'About D. James Poer.' },
    loadComponent: () => import('./components/about/about').then(({ About }) => About),
  },
  createProofRoute('engineering', 'Engineering'),
  createProofRoute('ux-product', 'UX & Product'),
  createProofRoute('accessibility', 'Accessibility'),
  createProofRoute('ai', 'AI & Innovation'),
  createProofRoute('creative', 'Creative'),
  createProofRoute('impact', 'Impact'),
  {
    path: 'resume',
    loadComponent: () => import('./components/resume/resume').then(({ Resume }) => Resume),
  },
  {
    path: 'thingamajob/brief/:token',
    title: 'Hiring brief | D. James Poer',
    data: { robots: 'noindex, nofollow', canonicalPath: '/thingamajob' },
    loadComponent: () =>
      import('./features/thingamajob/shared-brief').then(({ SharedBrief }) => SharedBrief),
  },
  {
    path: 'thingamajob',
    title: 'Thingamajob: Evidence-Backed Hiring Briefs | D. James Poer',
    data: {
      description:
        'Thingamajob turns a job posting into an evidence-backed hiring brief for D. James Poer: where he fits, the work that proves it, and a tailored résumé.',
    },
    loadComponent: () =>
      import('./components/thingamajob-product/thingamajob-product').then(
        ({ ThingamajobProduct }) => ThingamajobProduct,
      ),
  },
  {
    path: 'non-disclosure-agreement',
    redirectTo: '/nda',
    pathMatch: 'full' as const,
  },
  {
    path: 'NDA',
    redirectTo: '/nda',
    pathMatch: 'full' as const,
  },
  {
    path: 'nda/received',
    title: 'Received agreements | D. James Poer',
    data: {
      robots: 'noindex, nofollow',
      description: 'Review signed mutual NDAs. Only the site owner can open this page.',
    },
    loadComponent: () =>
      import('./features/nda/nda-received').then(({ NdaReceived }) => NdaReceived),
  },
  {
    path: 'nda',
    title: 'Mutual NDA | D. James Poer',
    data: {
      description:
        'Download the mutual non-disclosure agreement for djamespoer.com and related projects, and upload a signed PDF. Signed copies stay in private storage.',
    },
    loadComponent: () => import('./features/nda/nda').then(({ NdaPage }) => NdaPage),
  },
  {
    path: 'terms-of-service',
    title: 'Terms of Service | D. James Poer',
    data: { description: 'Terms for using djamespoer.com and its interactive tools.' },
    loadComponent: () =>
      import('./features/terms-of-service/terms-of-service').then(
        ({ TermsOfService }) => TermsOfService,
      ),
  },
  {
    path: 'privacy-policy',
    title: 'Privacy Policy | D. James Poer',
    data: {
      description:
        'How djamespoer.com handles website analytics, browser storage, evaluation inputs, email, and signed agreements.',
    },
    loadComponent: () =>
      import('./features/privacy-policy/privacy-policy').then(({ PrivacyPolicy }) => PrivacyPolicy),
  },
  {
    path: 'cookie-policy',
    title: 'Cookie Policy | D. James Poer',
    data: { description: 'How the site remembers your playful cookie preferences.' },
    loadComponent: () =>
      import('./features/cookie-preferences/cookie-policy').then(
        ({ CookiePolicy }) => CookiePolicy,
      ),
  },
  ...['product-journal', 'product-journal/:date'].map((path): Route => ({
    path,
    title: 'Product Journal | D. James Poer',
    data: { description: 'Daily Scrum briefs and the history of building djamespoer.com.' },
    loadComponent: () =>
      import('./components/daily-scrum-brief/product-journal').then(
        ({ ProductJournal }) => ProductJournal,
      ),
  })),
  {
    path: 'buildometer',
    title: 'Buildometer | D. James Poer',
    data: {
      description:
        'Project completion, shipping frequency, scope and quality: evidence-backed project instruments.',
    },
    loadComponent: () =>
      import('./components/buildometer/buildometer').then(({ Buildometer }) => Buildometer),
  },
  // SCRUM-252: passwordless sign-in. Lazy, so WebAuthn code never loads on other pages.
  // Prerendered and indexable (signed-out state only): no client-only shell, no footer jump.
  {
    path: 'sign-in',
    title: 'Sign in | D. James Poer',
    data: { robots: 'index, follow', description: 'Sign in to djamespoer.com with a passkey or an emailed link.' },
    loadComponent: () => import('./features/auth/sign-in/sign-in').then(({ SignIn }) => SignIn),
  },
  {
    path: 'sign-in/link',
    title: 'Finish signing in | D. James Poer',
    data: { robots: 'index, follow', description: 'Finish signing in to djamespoer.com from an emailed link.' },
    loadComponent: () =>
      import('./features/auth/sign-in-link/sign-in-link').then(({ SignInLink }) => SignInLink),
  },
  {
    path: 'account',
    title: 'Your account | D. James Poer',
    data: { robots: 'index, follow', description: 'Your djamespoer.com account: display name, passkeys and sign-out.' },
    loadComponent: () => import('./features/auth/account/account').then(({ Account }) => Account),
  },
  ...routedHomepageCampaigns.map((campaignId): Route => ({
    path: campaignId,
    pathMatch: 'full',
    data: homeCampaignData(),
    resolve: { homeCampaign: () => loadHomepageCampaign(campaignId, inject(DOCUMENT)) },
    title: PUBLIC_PAGES[0].title,
    loadComponent: () => import('./components/home/home').then(({ Home }) => Home),
  })),
  {
    matcher: (segments: UrlSegment[]) =>
      segments.length === 1 && isCampaignId(segments[0].path)
        ? { consumed: segments, posParams: { campaignId: segments[0] } }
        : null,
    resolve: { homeCampaign: (route: ActivatedRouteSnapshot) => loadHomepageCampaign(route.paramMap.get('campaignId') ?? '', inject(DOCUMENT)) },
    title: PUBLIC_PAGES[0].title,
    data: homeCampaignData(),
    loadComponent: () => import('./components/home/home').then(({ Home }) => Home),
  },
  {
    // Existing routes take priority over the homepage campaign namespace.
    path: '**',
    title: NOT_FOUND.title,
    data: { description: NOT_FOUND.description, robots: 'noindex, nofollow' },
    loadComponent: () =>
      import('./components/not-found/not-found').then(({ NotFound }) => NotFound),
  },
].map((route: Route) => {
  const page = PUBLIC_PAGES.find((entry) => entry.path === route.path);
  return page
    ? {
        ...route,
        title: page.title,
        data: {
          ...route.data,
          description: page.description,
          ...(route.path !== 'consulting' && destinationSlides('/' + route.path).length
            ? { heroDestination: '/' + route.path }
            : {}),
        },
      }
    : route;
});

function homeCampaignData() {
  return {
    canonicalPath: '/',
    layout: 'independent',
    description: PUBLIC_PAGES[0].description,
    robots: 'index, follow',
  };
}
