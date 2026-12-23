// Public, non-application cards for exact downloadable résumé versions.
// Each code is a stable version attribution, not an applicant or employer ID.
export interface ResumeAudienceCard {
  code: string;
  assetId: string;
  fallback: string | null;
  roleDimension: string;
  title: string;
  jobTitle?: string;
  intro: string;
  strengths: { text: string; why: string }[];
}
export const RESUME_AUDIENCE_CARDS: readonly ResumeAudienceCard[] = [
  {
    "code": "c-r9fa415e8173ce98",
    "assetId": "front-end-engineer-v4",
    "fallback": "c-k7m2",
    "roleDimension": "front-end-engineer",
    "title": "Senior Front-End Engineer",
    "intro": "I build robust TypeScript interfaces that stand up to real devices, deadlines and years of maintenance. My Angular work spans early Angular 2 to Angular 22, including enterprise insurance and state licensing. My React showroom is proof that I can bring the same discipline to a new stack.",
    "strengths": [
      {
        "text": "Production Angular and TypeScript",
        "why": "From early Angular 2 through Angular 22: TCC state licensing, EXL LifePRO and today's portfolio."
      },
      {
        "text": "Enterprise UI delivery",
        "why": "Designed approximately 40% of LifePRO v20/v21 screens and workflows; implemented Angular, Bootstrap, PrimeNG and Sass work."
      },
      {
        "text": "Maintainable solutions",
        "why": "Converted a proposed 25-point accessibility rewrite to a five-point story and implemented the scoped fix in two hours with about 150 lines of Sass."
      },
      {
        "text": "Reusable components",
        "why": "TCC shared PrimeNG controls, Developers Guide, responsive Smart Grid and typed table metadata."
      },
      {
        "text": "React and production performance",
        "why": "Directed React/TypeScript/Three.js showroom with usable poster fallback and deferred WebGL."
      },
      {
        "text": "Evidence-based acceptance",
        "why": "My own designed A–Z™ tests product changes; physical-device and scoped automated checks verify behavior."
      }
    ]
  },
  {
    "code": "c-re565230d1652ecc",
    "assetId": "front-end-architect-v4",
    "fallback": "c-r4v8",
    "roleDimension": "front-end-architect",
    "title": "Front-End Architect",
    "intro": "I design front-end architecture around the cost of change. I led Angular technical delivery on Vertex, exposed modernization risks in LifePRO, and now build a production portfolio with shared components, lazy routes, signals and constrained dependencies.",
    "strengths": [
      {
        "text": "Architecture for change",
        "why": "Angular 22 standalone components, signals, lazy routing, build budgets and deliberate dependency choices."
      },
      {
        "text": "Framework modernization",
        "why": "Isolated LifePRO fork advanced from Angular 7 to 10 and revealed compatibility risks; official product remained on 7."
      },
      {
        "text": "Delivery under pressure",
        "why": "Led Vertex technical delivery on a roughly six-week trade-show schedule; introduced reusable implementation patterns at TCC."
      },
      {
        "text": "Maintainability and accessibility",
        "why": "Reduced a proposed 25-point rewrite to five points and implemented the scoped Sass fix in two hours."
      },
      {
        "text": "System boundaries",
        "why": "Designed evidence-provenance and review boundaries for Thingamajob and reusable frontend/Worker APIs."
      },
      {
        "text": "Technical guidance",
        "why": "Developers Guide, coaching developers in semantic HTML and Sass, and advising distributed engineering teams."
      }
    ]
  },
  {
    "code": "c-r2eabd579458f0b8",
    "assetId": "design-engineer-v4",
    "fallback": "c-t6q3",
    "roleDimension": "design-engineer",
    "title": "Design Engineer",
    "intro": "I bridge interaction design and production engineering. I designed approximately 40% of LifePRO v20/v21 screens and workflows using Justinmind (functionally equivalent to Figma for high-fidelity interaction design), then applied that design judgment to actual Angular interfaces and current React products.",
    "strengths": [
      {
        "text": "High-fidelity interaction design",
        "why": "Designed roughly 40% of LifePRO v20/v21 screens and workflows using Justinmind, a functional equivalent to Figma for high-fidelity interactive experience designs."
      },
      {
        "text": "Complex domain learning",
        "why": "Earlier Life, Accident and Health insurance experience and Angular engineering supported translating unfamiliar carrier rules and segment workflows."
      },
      {
        "text": "Design-to-code delivery",
        "why": "Implemented selected LifePRO workflows in Angular; TCC research translated policy requirements into production Angular UIs."
      },
      {
        "text": "Research-informed decisions",
        "why": "Approximately 30 comparative Oregon sessions shaped a hybrid design and informed Ascend and New Jersey."
      },
      {
        "text": "Creative production engineering",
        "why": "Directed the React/Three.js showroom's poster, deferred loading and interaction controls; accepted the working product."
      },
      {
        "text": "Toolmaking and acceptance",
        "why": "Designed my own A–Z™ to test site changes; combine acceptance evidence with maintainable implementation."
      }
    ]
  },
  {
    "code": "c-r5f497d886ea5a2e",
    "assetId": "design-systems-v4",
    "fallback": "c-m9x2",
    "roleDimension": "design-systems",
    "title": "Design Systems Engineer",
    "intro": "I turn interface decisions into reusable implementation contracts. At TCC I maintained shared PrimeNG controls across state-program implementations; at EXL I worked inside the LifePRO system. My Angular portfolio demonstrates how accessible component behavior and responsive layouts can remain consistent as products evolve.",
    "strengths": [
      {
        "text": "Shared component contracts",
        "why": "Maintained a PrimeNG fork and reusable table/pagination controls across Ascend and its state customizations."
      },
      {
        "text": "Accessible component behavior",
        "why": "Designed a responsive Smart Grid correction preserving native semantics, column metadata, explicit headers and focusable actions."
      },
      {
        "text": "Existing enterprise design systems",
        "why": "Implemented LifePRO workflows within shared Angular, Bootstrap, and PrimeNG boundaries."
      },
      {
        "text": "Systemic correction",
        "why": "Reframed a specific Section 508 remediation as a shared Sass solution instead of a broad markup rewrite."
      },
      {
        "text": "Developer enablement",
        "why": "Authored Developers Guide patterns and coached developers on semantic HTML, Sass, WCAG and ARIA."
      },
      {
        "text": "Production consistency",
        "why": "Shared Angular standalone components, responsive layouts and design acceptance; A–Z™ helps test changes."
      }
    ]
  },
  {
    "code": "c-r5ab00ce14c02d6d",
    "assetId": "ux-engineer-v4",
    "fallback": "c-p3h7",
    "roleDimension": "ux-engineer",
    "title": "Senior UX Engineer",
    "intro": "I turn complex business rules and observed user friction into working interfaces. I combined roughly 30 comparative Oregon usability sessions, enterprise insurance interaction design, front-end engineering and accessibility to create experiences that are usable and implementable.",
    "strengths": [
      {
        "text": "Interaction design at enterprise scale",
        "why": "Designed approximately 40% of LifePRO v20/v21 screens and workflows with analyst and PO input."
      },
      {
        "text": "High-fidelity prototypes",
        "why": "Justinmind is functionally equivalent to Figma for high-fidelity interactive experience designs; embedded notes communicated complex segment behavior to offshore teams."
      },
      {
        "text": "Research translated into products",
        "why": "About 30 comparative Oregon usability sessions informed Ascend and New Jersey; combined strongest observed interactions."
      },
      {
        "text": "Organizational UX practice",
        "why": "Co-developed a BA/UX working model standardized at TCC and trained developers on implementation/accessibility."
      },
      {
        "text": "Accessible UX engineering",
        "why": "Directed physical iPhone grid correction preserving meaningful data relationships; delivered actual Angular workflows."
      },
      {
        "text": "Designing tools for outcomes",
        "why": "My own designed A–Z™ tests changes; Thingamajob explores evidence-backed workflow and user decisions."
      }
    ]
  },
  {
    "code": "c-r94d1e011016d0c2",
    "assetId": "accessibility-engineer-v4",
    "fallback": "c-w8n4",
    "roleDimension": "accessibility-engineer",
    "title": "Accessibility Engineer",
    "intro": "I solve accessibility barriers in working software, not just in an audit report. My EXL and TCC experience combines Section 508, WCAG, reusable components, engineering judgment, training and real-device validation; today's portfolio puts the same principles into production.",
    "strengths": [
      {
        "text": "Section 508 remediation",
        "why": "Reduced a proposed 25-point rewrite to five points and delivered the scoped fix in two hours with about 150 lines of reusable Sass."
      },
      {
        "text": "Enterprise accessibility leadership",
        "why": "Guided LifePRO senior leaders and distributed developers on 508 and WCAG implementation."
      },
      {
        "text": "Reusable accessible interfaces",
        "why": "TCC PrimeNG fork, shared table controls and developer training in semantic HTML, Sass, WCAG and ARIA."
      },
      {
        "text": "Responsive native semantics",
        "why": "Smart Grid mobile cards retained table semantics, explicit header references and focusable actions."
      },
      {
        "text": "Actual user behavior",
        "why": "Independent production speedreader checks verified playback, pause, navigation and focus return; iPhone visual acceptance separate from AT testing."
      },
      {
        "text": "Evidence over checkboxes",
        "why": "Target WCAG 2.2 AA; use NVDA, axe, Lighthouse, keyboard and scoped physical-device acceptance."
      }
    ]
  },
  {
    "code": "c-r2fae07c8ca89401",
    "assetId": "full-career-spectrum-v4",
    "fallback": null,
    "roleDimension": "default",
    "title": "Full Career Spectrum",
    "intro": "I bring together senior front-end engineering, UX research, interaction design, accessibility, architecture and practical delivery judgment. From insurance and public-sector software to responsive production web products, I solve the underlying problem rather than stopping at the boundaries of a title.",
    "strengths": [
      {
        "text": "Front-end engineering",
        "why": "Angular early release-candidate era to Angular 22, TypeScript, enterprise LifePRO and TCC state licensing, plus current React products."
      },
      {
        "text": "Complex interaction design",
        "why": "Approximately 40% of LifePRO v20/v21 workflows designed using functional Figma-equivalent Justinmind, with offshore implementation notes."
      },
      {
        "text": "Research and leadership",
        "why": "Roughly 30 Oregon comparative usability sessions informed Ascend and New Jersey; BA/UX collaboration model standardized across TCC."
      },
      {
        "text": "Accessibility and practical problem solving",
        "why": "A 25-point rewrite reframed to five points, delivered in two hours with roughly 150 lines of Sass."
      },
      {
        "text": "Delivery and business results",
        "why": "Six-week Vertex technical delivery and BMW month-end processing cut from about 2.5 days to 15 minutes."
      },
      {
        "text": "Design and build my own tools",
        "why": "A–Z™, Thingamajob, Buildometer and the portfolio demonstrate willingness to design tools and improve the way work gets done."
      }
    ]
  }
];
export const PLATFORM_AUDIENCE_CARDS: readonly ResumeAudienceCard[] = [
  {
    "code": "c-7b6a77cd843c956a",
    "assetId": "PLAT-01",
    "fallback": null,
    "roleDimension": "default",
    "title": "Welcome from LinkedIn",
    "intro": "I bridge interaction design and production engineering to make complicated enterprise applications easier to use and maintain. My experience spans Angular/TypeScript architecture, accessibility, design systems and regulated workflows. Explore the work behind the claims, choose the résumé tailored to your role, or use Thingamajob to evaluate an exact opportunity.",
    "strengths": [
      {
        "text": "Angular/TypeScript production engineering",
        "why": "early Angular 2 adoption; TCC Vertex six-week delivery; current Angular 22 portfolio."
      },
      {
        "text": "UX and interaction design",
        "why": "EXL LifePRO v20/v21 ~40% screens/workflows; high-fidelity Justinmind IxDs, functionally equivalent for interaction design."
      },
      {
        "text": "Accessibility and design systems",
        "why": "TCC shared PrimeNG fork used in four implementations; EXL scoped accessibility remediation with ~150 lines Sass."
      },
      {
        "text": "Research and enterprise workflow",
        "why": "~30 Oregon comparative sessions; regulated IPS forms and EXL insurance requirements."
      },
      {
        "text": "Architectural and delivery judgment",
        "why": "BMW finance month-end 2.5 days to 15 minutes; current reusable products and human-reviewed AI workflows."
      },
      {
        "text": "Role-specific résumé library and Thingamajob",
        "why": "six role versions, comprehensive résumé and evidence-based custom matching."
      }
    ],
    "jobTitle": "Senior UX Engineer & Front-End Architect"
  },
  {
    "code": "c-049c79aa589684f0",
    "assetId": "PLAT-02",
    "fallback": null,
    "roleDimension": "default",
    "title": "Welcome from Jobgether",
    "intro": "Looking for a senior engineer who can both design and build? I bring 15+ years of frontend and digital-product experience, with enterprise UX, Angular, design systems and accessibility depth. I work remotely from Florida. See six role-specific résumés or use Thingamajob to match my verified experience directly to your role.",
    "strengths": [
      {
        "text": "Angular/TypeScript production engineering",
        "why": "early Angular 2 adoption; TCC Vertex six-week delivery; current Angular 22 portfolio."
      },
      {
        "text": "UX and interaction design",
        "why": "EXL LifePRO v20/v21 ~40% screens/workflows; high-fidelity Justinmind IxDs, functionally equivalent for interaction design."
      },
      {
        "text": "Accessibility and design systems",
        "why": "TCC shared PrimeNG fork used in four implementations; EXL scoped accessibility remediation with ~150 lines Sass."
      },
      {
        "text": "Research and enterprise workflow",
        "why": "~30 Oregon comparative sessions; regulated IPS forms and EXL insurance requirements."
      },
      {
        "text": "Architectural and delivery judgment",
        "why": "BMW finance month-end 2.5 days to 15 minutes; current reusable products and human-reviewed AI workflows."
      },
      {
        "text": "Role-specific résumé library and Thingamajob",
        "why": "six role versions, comprehensive résumé and evidence-based custom matching."
      }
    ],
    "jobTitle": "Senior UX Engineer & Front-End Architect"
  },
  {
    "code": "c-fd71cc28ac21f55f",
    "assetId": "PLAT-03",
    "fallback": null,
    "roleDimension": "default",
    "title": "Welcome from Indeed",
    "intro": "I help employers modernize complex web applications through hands-on Angular and TypeScript, interaction design and accessibility. The portfolio demonstrates the work, not just keywords. Choose a role-specific résumé or generate an exact evidence-based hiring brief.",
    "strengths": [
      {
        "text": "Angular/TypeScript production engineering",
        "why": "early Angular 2 adoption; TCC Vertex six-week delivery; current Angular 22 portfolio."
      },
      {
        "text": "UX and interaction design",
        "why": "EXL LifePRO v20/v21 ~40% screens/workflows; high-fidelity Justinmind IxDs, functionally equivalent for interaction design."
      },
      {
        "text": "Accessibility and design systems",
        "why": "TCC shared PrimeNG fork used in four implementations; EXL scoped accessibility remediation with ~150 lines Sass."
      },
      {
        "text": "Research and enterprise workflow",
        "why": "~30 Oregon comparative sessions; regulated IPS forms and EXL insurance requirements."
      },
      {
        "text": "Architectural and delivery judgment",
        "why": "BMW finance month-end 2.5 days to 15 minutes; current reusable products and human-reviewed AI workflows."
      },
      {
        "text": "Role-specific résumé library and Thingamajob",
        "why": "six role versions, comprehensive résumé and evidence-based custom matching."
      }
    ],
    "jobTitle": "Senior UX Engineer & Front-End Architect"
  },
  {
    "code": "c-6e4317eee052b4cc",
    "assetId": "PLAT-04",
    "fallback": null,
    "roleDimension": "default",
    "title": "Welcome from Built In",
    "intro": "I design and build scalable interfaces at the intersection of product, frontend architecture and accessibility. From enterprise Angular work through my current production products, I make complex workflows simpler without sacrificing technical maintainability. See the source-backed portfolio and choose the résumé relevant to your role.",
    "strengths": [
      {
        "text": "Angular/TypeScript production engineering",
        "why": "early Angular 2 adoption; TCC Vertex six-week delivery; current Angular 22 portfolio."
      },
      {
        "text": "UX and interaction design",
        "why": "EXL LifePRO v20/v21 ~40% screens/workflows; high-fidelity Justinmind IxDs, functionally equivalent for interaction design."
      },
      {
        "text": "Accessibility and design systems",
        "why": "TCC shared PrimeNG fork used in four implementations; EXL scoped accessibility remediation with ~150 lines Sass."
      },
      {
        "text": "Research and enterprise workflow",
        "why": "~30 Oregon comparative sessions; regulated IPS forms and EXL insurance requirements."
      },
      {
        "text": "Architectural and delivery judgment",
        "why": "BMW finance month-end 2.5 days to 15 minutes; current reusable products and human-reviewed AI workflows."
      },
      {
        "text": "Role-specific résumé library and Thingamajob",
        "why": "six role versions, comprehensive résumé and evidence-based custom matching."
      }
    ],
    "jobTitle": "Senior UX Engineer & Front-End Architect"
  },
  {
    "code": "c-b4e5cfb9509b39a0",
    "assetId": "PLAT-05",
    "fallback": null,
    "roleDimension": "default",
    "title": "Welcome from Monster",
    "intro": "My career combines practical UX research, enterprise interface delivery, reusable frontend architecture and accessibility. I can translate complicated requirements into usable production software. Explore the career evidence, download the relevant résumé or use Thingamajob to match an open role.",
    "strengths": [
      {
        "text": "Angular/TypeScript production engineering",
        "why": "early Angular 2 adoption; TCC Vertex six-week delivery; current Angular 22 portfolio."
      },
      {
        "text": "UX and interaction design",
        "why": "EXL LifePRO v20/v21 ~40% screens/workflows; high-fidelity Justinmind IxDs, functionally equivalent for interaction design."
      },
      {
        "text": "Accessibility and design systems",
        "why": "TCC shared PrimeNG fork used in four implementations; EXL scoped accessibility remediation with ~150 lines Sass."
      },
      {
        "text": "Research and enterprise workflow",
        "why": "~30 Oregon comparative sessions; regulated IPS forms and EXL insurance requirements."
      },
      {
        "text": "Architectural and delivery judgment",
        "why": "BMW finance month-end 2.5 days to 15 minutes; current reusable products and human-reviewed AI workflows."
      },
      {
        "text": "Role-specific résumé library and Thingamajob",
        "why": "six role versions, comprehensive résumé and evidence-based custom matching."
      }
    ],
    "jobTitle": "Senior UX Engineer & Front-End Architect"
  },
  {
    "code": "c-5e1409fc6edca862",
    "assetId": "PLAT-06",
    "fallback": null,
    "roleDimension": "default",
    "title": "Welcome from ApplyAll",
    "intro": "I bring senior design, frontend engineering and accessibility experience across enterprise insurance, government, education and current production applications. The portfolio offers multiple relevant résumé versions and exact role-based alignment through Thingamajob.",
    "strengths": [
      {
        "text": "Angular/TypeScript production engineering",
        "why": "early Angular 2 adoption; TCC Vertex six-week delivery; current Angular 22 portfolio."
      },
      {
        "text": "UX and interaction design",
        "why": "EXL LifePRO v20/v21 ~40% screens/workflows; high-fidelity Justinmind IxDs, functionally equivalent for interaction design."
      },
      {
        "text": "Accessibility and design systems",
        "why": "TCC shared PrimeNG fork used in four implementations; EXL scoped accessibility remediation with ~150 lines Sass."
      },
      {
        "text": "Research and enterprise workflow",
        "why": "~30 Oregon comparative sessions; regulated IPS forms and EXL insurance requirements."
      },
      {
        "text": "Architectural and delivery judgment",
        "why": "BMW finance month-end 2.5 days to 15 minutes; current reusable products and human-reviewed AI workflows."
      },
      {
        "text": "Role-specific résumé library and Thingamajob",
        "why": "six role versions, comprehensive résumé and evidence-based custom matching."
      }
    ],
    "jobTitle": "Senior UX Engineer & Front-End Architect"
  }
];
export const PUBLIC_AUDIENCE_CARDS = [...RESUME_AUDIENCE_CARDS, ...PLATFORM_AUDIENCE_CARDS];
export function resumeAudienceCard(code: string | undefined): ResumeAudienceCard | undefined {
  return PUBLIC_AUDIENCE_CARDS.find(card => card.code === code);
}
