import ARTICLE_SUMMARIES from './generated-articles/summaries.json' with { type: 'json' };

export interface ArticleSummary {
  kind?: string;
  slug: string;
  author: string;
  title: string;
  dek: string;
  description?: string;
  subtitle?: string;
  publishedDate: string;
  modifiedDate: string;
}

// Summaries only: the full articles are loaded by their individual lazy routes.
export function newestArticlesFirst(articles: readonly ArticleSummary[]): ArticleSummary[] {
  // ISO publication dates sort chronologically; stable ties preserve existing same-day order.
  return [...articles].sort((a, b) => b.publishedDate.localeCompare(a.publishedDate));
}

export const CANONICAL_PUBLICATIONS: readonly ArticleSummary[] = ARTICLE_SUMMARIES;
export const ARTICLES = newestArticlesFirst(CANONICAL_PUBLICATIONS.filter(({ kind }) => !kind));
// Unlisted articles remain published and keep their existing routes and metadata.
const UNLISTED_ARTICLE_SLUG = 'flex';
export const LISTED_ARTICLES = ARTICLES.filter(({ slug }) => slug !== UNLISTED_ARTICLE_SLUG);

export const SPEEDREADER_CASE_STUDY = CANONICAL_PUBLICATIONS.find(
  ({ kind, slug }) => kind === 'case-study' && slug === 'speedreader',
);

/** Published public content only. Shared by routing, prerendering and the sitemap. */
export const SITE_ORIGIN = 'https://djamespoer.com';
export const PROFESSIONAL_NAME = 'D. James Poer';
export const PROFESSIONAL_ROLE = 'Senior UX Engineer and Front-End Architect';
export const PUBLIC_PROFILES = [
  'https://www.linkedin.com/in/djamespoer',
  'https://github.com/mentalnote74',
];

/** A link-preview card (Open Graph / Twitter). Size it 1200×628 so every network shows it whole. */
export interface ShareImage {
  path: `/${string}`;
  width: number;
  height: number;
  alt: string;
}

export interface PublicPage {
  path: string;
  title: string;
  description: string;
  kind?: 'profile' | 'work' | 'article';
  lastModified?: string;
  article?: ArticleSummary;
  image?: ShareImage;
  /** A page whose work is a usable tool is described to search engines as a WebApplication. */
  application?: { name: string; category: string };
  /** Kept live for existing links, but out of the sitemap. Its route sets noindex. */
  unlisted?: true;
}

export const PUBLIC_PAGES: readonly PublicPage[] = [
  {
    path: '',
    title: 'D. James Poer | Senior UX Engineer & Front-End Architect',
    description:
      'D. James Poer builds Angular and TypeScript interfaces for enterprise applications, combining UX engineering, design engineering, accessibility, WCAG and Section 508 experience.',
  },
  {
    path: 'consulting',
    title: 'UX & Front-End Engineering Consulting | D. James Poer',
    description: 'Independent UX engineering and front-end consulting: Angular modernization, accessibility audits, design systems, performance, UX reviews and web application development. Discuss your project.',
  },
  {
    path: 'about',
    title: 'About D. James Poer | UX Engineering & Front-End Architecture',
    description:
      'Meet D. James Poer: Senior UX Engineer and Front-End Architect working across design, Angular development, accessibility and product thinking.',
    kind: 'profile',
  },
  {
    path: 'engineering',
    title: 'Angular & TypeScript Front-End Engineering | D. James Poer',
    description:
      'Front-end architecture in practice: D. James Poer’s Angular components, TypeScript, semantic HTML, Sass, testing, performance and production delivery.',
  },
  {
    path: 'ux-product',
    title: 'UX Research & Product Engineering | D. James Poer',
    description:
      'D. James Poer connects user research, collaborative usability testing, workflow design and front-end implementation in enterprise applications.',
  },
  {
    path: 'accessibility',
    title: 'WCAG & Section 508 Accessibility Engineering | D. James Poer',
    description:
      'Accessibility engineering evidence from D. James Poer: semantic HTML, WCAG, Section 508, reusable components, systemic Sass solutions and human validation.',
  },
  {
    path: 'ai',
    title: 'Human-in-the-Loop AI Product Development | D. James Poer',
    description:
      'D. James Poer’s human-directed AI development model: agent orchestration, evidence-backed career tooling, product judgment, testing and production verification.',
  },
  {
    path: 'creative',
    title: 'Creative Design & Front-End Craft | D. James Poer',
    description:
      'Explore D. James Poer’s creative practice through visual design, interaction, illustrated portfolio concepts, experimentation and production craft.',
  },
  {
    path: 'impact',
    title: 'UX & Engineering Outcomes | D. James Poer',
    description:
      'Career evidence of D. James Poer’s operational improvements, research-informed products, predictable workflows and systemic accessibility solutions.',
  },
  {
    path: 'work/djamespoer',
    title: 'Building djamespoer.com: Angular Portfolio Case Study | D. James Poer',
    description:
      'The portfolio is the proof: D. James Poer’s Angular architecture, accessibility, AI-assisted development, performance measurement and continuous delivery in a live product.',
    kind: 'work',
  },
  {
    path: 'work/exl',
    title: 'EXL / LifePRO Work History: UX & Accessibility | D. James Poer',
    description:
      'D. James Poer’s EXL / LifePRO work: Senior Web Designer, enterprise UX, Section 508 accessibility, reusable Sass and Angular modernization, October 2019–April 2023.',
    kind: 'work',
  },
  {
    path: 'work/ips',
    title: 'IPS / PowerSchool Work History | D. James Poer',
    description:
      'D. James Poer’s UI Developer work at Indianapolis Public Schools, August–October 2019: PowerSchool workflow rules with JavaScript, jQuery, HTML and CSS.',
    kind: 'work',
  },
  {
    path: 'work/tcc',
    title: 'TCC Work History: UX Research & Angular Development | D. James Poer',
    description:
      'D. James Poer’s TCC experience, May 2015–June 2019: collaborative usability research, Oregon / Ascend, enterprise workflows, e-tcc.com and Vertex Angular development.',
    kind: 'work',
  },
  {
    path: 'work/dr',
    title: 'Dreyer & Reinbold Work History | D. James Poer',
    description:
      'D. James Poer’s Dreyer & Reinbold work, September 2011–May 2015: dealership websites, vehicle photography, vendor integrations and a classic-ASP intranet.',
    kind: 'work',
  },
  {
    path: 'case-studies/shady-white-van',
    title: 'Shady White Van: Fake Band. Real Music. | D. James Poer',
    description:
      'A fake band became a React, Three.js and Blender playground: 26 van treatments, procedural graphics, accessibility and human-directed AI development.',
    kind: 'work',
    lastModified: '2026-11-01',
  },
  {
    path: 'case-studies/creative-town',
    title: 'Creative Town | D. James Poer',
    description:
      'Could I make something recognizably the same every time you visited, but different enough to make you look twice?',
    // SCRUM-99: hidden until Creative Town is reworked.
    unlisted: true,
  },
  {
    path: 'case-studies/exl',
    title: 'LifePRO Accessibility & Angular Modernization Case Study | D. James Poer',
    description:
      'How D. James Poer addressed LifePRO’s systemic accessibility problem with reusable Sass and explored Angular modernization in a personal product fork.',
    kind: 'work',
  },
  {
    path: 'case-studies/ips',
    title: 'PowerSchool Business-Rule UX Case Study | D. James Poer',
    description:
      'How D. James Poer translated district policy into predictable PowerSchool validation and dependent workflow behavior with Indianapolis Public Schools leadership.',
    kind: 'work',
  },
  {
    path: 'case-studies/tcc',
    title: 'Oregon / Ascend Usability Research Case Study | D. James Poer',
    description:
      'How observing Oregon users and collaborative usability testing shaped Ascend, connecting research, business analysis and front-end engineering at TCC.',
    kind: 'work',
  },
  {
    path: 'case-studies/dr',
    title: 'The 15-Minute Month End: Classic ASP Case Study | D. James Poer',
    description:
      'D. James Poer’s Dreyer & Reinbold case study: configurable incentive rules and commission processing within an existing pre-.NET classic-ASP intranet.',
    kind: 'work',
  },
  {
    path: 'resume',
    title: 'Choose Your Resume | D. James Poer',
    description:
      'Download a resume written for your role or the full career spectrum, or go to Thingamajob for a job-specific resume.',
  },
  {
    path: 'thingamajob',
    title: 'Thingamajob: Evidence-Backed Hiring Briefs | D. James Poer',
    description:
      'Thingamajob turns a job posting into an evidence-backed hiring brief for D. James Poer: where he fits, the work that proves it, and a tailored résumé.',
    kind: 'work',
    image: {
      path: '/assets/share/thingamajob.jpg',
      width: 1200,
      height: 628,
      alt: 'A brass machine of gears, gauges, fans, and a glowing glass flask.',
    },
    application: { name: 'Thingamajob', category: 'BusinessApplication' },
  },
  {
    path: 'a-z',
    title: 'A–Z Testing Case Study | D. James Poer',
    description:
      'A case study in audience-specific content, stable links, and feedback on djamespoer.com.',
  },
  {
    path: 'buildometer',
    title: 'Buildometer: Evidence-Backed Project Delivery | D. James Poer',
    description:
      'Measure the live djamespoer.com project: known scope, shipped story points, estimated completion, historical throughput and bug lifecycle, with explicit measurement limits.',
    kind: 'work',
  },
  {
    path: 'product-journal',
    title: 'Product Journal & Daily Scrum History | D. James Poer',
    description:
      'Dated development notes from building djamespoer.com: work completed, current priorities, impediments and project evidence preserved in the Daily Scrum journal.',
  },
  {
    path: 'terms-of-service',
    title: 'Terms of Service | D. James Poer',
    description: 'Terms for using djamespoer.com and its interactive tools.',
  },
  {
    path: 'nda',
    title: 'Mutual NDA | D. James Poer',
    description:
      'Download the mutual non-disclosure agreement for djamespoer.com and related projects, and upload a signed PDF. Signed copies stay in private storage.',
    lastModified: '2026-12-14',
  },
  {
    path: 'privacy-policy',
    title: 'Privacy Policy | D. James Poer',
    description:
      'How djamespoer.com handles website analytics, browser storage, evaluation inputs, email, and signed agreements.',
  },
  {
    path: 'cookie-policy',
    title: 'Cookie Policy | D. James Poer',
    description:
      'How djamespoer.com stores playful cookie preferences, how long they last, how to change them and how they remain separate from Google Analytics.',
  },
  {
    path: 'blognostisphere',
    title: 'Blognostisphere | D. James Poer',
    description:
      'Original articles on UX, front-end engineering and AI, written under D. James Poer’s direction as Blognosticator and grounded in building djamespoer.com.',
    lastModified: ARTICLES[0].publishedDate,
  },
  ...(SPEEDREADER_CASE_STUDY
    ? [
        {
          path: 'case-studies/speedreader',
          title: SPEEDREADER_CASE_STUDY.title + ' | D. James Poer',
          description: SPEEDREADER_CASE_STUDY.description ?? SPEEDREADER_CASE_STUDY.dek,
          lastModified: SPEEDREADER_CASE_STUDY.modifiedDate,
          kind: 'work' as const,
        },
      ]
    : []),
  ...ARTICLES.map((article): PublicPage => ({
    path: `blognostisphere/${article.slug}`,
    title: `${article.title} | Blognostisphere`,
    description: article.description ?? article.dek,
    kind: 'article',
    lastModified: article.modifiedDate,
    article,
  })),
];

export function publicPageForPath(path: string): PublicPage | undefined {
  const normalized = path
    .split(/[?#]/)[0]
    .replace(/;[^/]*/g, '')
    .replace(/^\/+|\/+$/g, '');
  const page = PUBLIC_PAGES.find((entry) => entry.path === normalized);
  if (page) return page;
  const date = /^product-journal\/(\d{4}-\d{2}-\d{2})$/.exec(normalized)?.[1];
  if (date && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().startsWith(date)) {
    return {
      path: normalized,
      title: `Daily Scrum ${date} | D. James Poer Product Journal`,
      description: `The ${date} djamespoer.com development journal: completed work, current priorities and impediments recorded in that day’s Scrum brief.`,
    };
  }
  return undefined;
}

export function structuredDataForPage(page: PublicPage): Record<string, unknown> {
  const url = `${SITE_ORIGIN}/${page.path}`;
  const person = { '@id': `${SITE_ORIGIN}/#person` };
  const website = { '@id': `${SITE_ORIGIN}/#website` };
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        ...person,
        '@type': 'Person',
        name: PROFESSIONAL_NAME,
        url: `${SITE_ORIGIN}/about`,
        jobTitle: PROFESSIONAL_ROLE,
        sameAs: PUBLIC_PROFILES,
        ...(page.article ? { alternateName: page.article.author } : {}),
      },
      {
        ...website,
        '@type': 'WebSite',
        name: 'djamespoer.com',
        url: `${SITE_ORIGIN}/`,
        creator: person,
      },
      {
        '@type': page.kind === 'profile' ? 'ProfilePage' : 'WebPage',
        '@id': `${url}#page`,
        url,
        name: page.title,
        description: page.description,
        isPartOf: website,
        ...(page.kind === 'profile' ? { mainEntity: person } : { about: person }),
        ...(page.kind === 'work' && page.application
          ? {
              mainEntity: {
                '@type': 'WebApplication',
                '@id': `${url}#application`,
                name: page.application.name,
                url,
                applicationCategory: page.application.category,
                operatingSystem: 'Any (web browser)',
                creator: person,
                description: page.description,
                ...(page.image ? { image: SITE_ORIGIN + page.image.path } : {}),
              },
            }
          : page.kind === 'work'
          ? {
              mainEntity: {
                '@type': 'CreativeWork',
                '@id': `${url}#work`,
                name: page.title,
                url,
                author: person,
                description: page.description,
              },
            }
          : {}),
        ...(page.article
          ? {
              mainEntity: {
                '@type': 'BlogPosting',
                '@id': `${url}#article`,
                headline: page.article.title,
                description: page.description,
                url,
                author: person,
                publisher: person,
                datePublished: page.article.publishedDate,
                dateModified: page.article.modifiedDate,
                mainEntityOfPage: { '@id': `${url}#page` },
                isPartOf: website,
              },
            }
          : {}),
      },
    ],
  };
}
