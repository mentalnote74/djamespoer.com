import { hasLegacyTag } from './referrals-contract';
import type { ApplicationHomepage, ApplicationIntro } from '../../content/application-intro';
import { RESUME_AUDIENCE_CARDS } from '../../content/resume-cards';
import { RESUME_VERSIONS } from '../../content/resume-versions';
import { PROFESSIONAL_NAME } from '../../content/public-pages';

export type NetworkButton = 'email' | 'work' | 'resume' | 'refer' | 'services' | 'quote';
export interface NetworkInput {
  parentCode?: string | null;
  id?: string;
  recipientName: string;
  recipientEmail: string;
  campaign: string;
  subject: string;
  note: string;
  version: string;
  accordion: 'tmj' | 'bullets';
  buttons: NetworkButton[];
}
export const outcomes = [
  'Unrecorded',
  'Reply',
  'Introduction',
  'Opportunity',
  'Interview',
  'Placement',
  'Quote requested',
  'Project won',
  'Closed',
] as const;
export interface NetworkItem extends NetworkInput {
  outcome: (typeof outcomes)[number];
  id: string;
  code: string;
  category: 'mynetwork';
  objective: 'employment' | 'consulting';
  status:
    'draft' | 'publishing' | 'published' | 'sending' | 'sent' | 'failed' | 'revoking' | 'revoked';
  createdAt: number;
  updatedAt: number;
  emailedAt: number | null;
  referrals: number;
  attributionKey?: string;
}
export const versions = [
  ...RESUME_AUDIENCE_CARDS.map((c) => ({ title: c.title, assetId: c.assetId })),
  { title: 'Consulting', assetId: 'consulting' },
];
export const networkLabels = {
  email: 'Email me',
  work: 'See the work',
  resume: 'View résumé',
  refer: 'Refer James',
  services: 'View services',
  quote: 'Get a project quote',
};
export const services = [
  'Angular modernization',
  'Accessibility evaluation and remediation',
  'Performance and responsive layouts',
  'Workflow and UX design',
  'Design systems',
  'Websites, custom applications and automation',
];
export function invalidNetworkField(input: NetworkInput): string | null {
  for (const field of ['recipientName','subject','note'] as const) {
    if (hasLegacyTag(input[field])) return field;
  }
  const { buttons, version } = input;
  if (!versions.some((v) => v.assetId === version)) return 'version';
  const count = buttons.filter((b) => b !== 'refer').length;
  if (
    count < 1 ||
    count > 3 ||
    new Set(buttons).size !== buttons.length ||
    buttons.some(
      (b) =>
        !Object.hasOwn(networkLabels, b) ||
        (version === 'consulting' ? b === 'resume' : b === 'services' || b === 'quote'),
    )
  )
    return 'buttons';
  return null;
}
export function buildNetworkCard(input: NetworkInput, code: string): ApplicationHomepage {
  if (invalidNetworkField(input)) throw new Error('Invalid card selection');
  const audience = RESUME_AUDIENCE_CARDS.find((c) => c.assetId === input.version);
  const title = audience?.title ?? 'UX & Front-End Engineering Consulting';
  const links: Record<Exclude<NetworkButton, 'refer'>, string> = {
    email: 'mailto:djamespoer@djamespoer.com',
    work: '/work/djamespoer',
    resume: RESUME_VERSIONS.find((v) => v.assetId === input.version)?.href ?? '/resume',
    services: '/consulting#services',
    quote: '/consulting#contact',
  };
  const actions: ApplicationIntro['actions'] = input.buttons
    .filter((b) => b !== 'refer')
    .map((b) => ({
      label: networkLabels[b],
      href: links[b],
      icon: b === 'email' ? 'mail' : b === 'resume' ? 'file' : 'arrow',
    }));
  return {
    code,
    mynetwork: true,
    allowReferral: input.buttons.includes('refer'),
    fallback: audience?.code ?? null,
    intro: {
      title: PROFESSIONAL_NAME,
      subtitle: title,
      actions,
      children: [
        'Hi ' + input.recipientName + ',',
        ...input.note
          .split(/\r?\n/)
          .map((p) => p.trim())
          .filter(Boolean),
      ],
    },
    ...(input.accordion === 'bullets'
      ? {
          fit: {
            jobTitle: audience?.jobTitle ?? title,
            strengths: audience?.strengths ?? services.map((text) => ({ text, why: null })),
          },
        }
      : {}),
    ...(!audience
      ? {
          sections: {
            'after-me': {
              heading: 'Make complex software work better.',
              paragraphs: [
                'I help businesses improve the software they depend on. Work directly with me, from a second opinion to production code.',
              ],
              links: [{ label: 'Explore consulting', href: '/consulting' }],
            },
          },
        }
      : {}),
  };
}
