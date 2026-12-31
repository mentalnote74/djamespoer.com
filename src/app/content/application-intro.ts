import { isCampaignId, publishedHomepageCampaigns } from './campaign-path';
import type { HomeNode, HomeContent } from './home-content';

export { applicationCardScriptId } from './campaign-path';
export const applicationRecordMaxBytes = 16384;

export type ApplicationIntro = Pick<HomeContent['intro'], 'title' | 'subtitle' | 'children' | 'actions'>;

// A run of capitalized words, such as "Gather AI" or "inBrain".
const nameWord = '[a-z]*[A-Z0-9(]\\S*';
const employerName = '(' + nameWord + '(?: ' + nameWord + ')*)';
const employerPatterns = [
  /\bcontribute to (.+?)(?: right away)?\.?$/,
  new RegExp('\\bhelp ' + employerName),
  new RegExp('\\b(?:bring to|fits|maps to|at) ' + employerName),
];

function employerFrom(...texts: (string | undefined)[]): string | null {
  for (const pattern of employerPatterns) {
    for (const text of texts) {
      const name = pattern.exec(text ?? '')?.[1];
      if (name) return name.replace(/ \(.*\)$/, '').replace(/[’']s$|[.,]$/, '');
    }
  }
  return null;
}

/**
 * The heading above a card's list of strengths. It is always built from the list itself,
 * so a working note saved in the card's summary can never appear on the page.
 */
export function applicationFitHeading(fit: ApplicationFit, cardTitle?: string): string {
  const employer = employerFrom(fit.summary, cardTitle);
  return `${fit.strengths.length} ways I can contribute ${employer ? `to ${employer} ` : ''}right away`;
}

export function applicationProofActions(actions: ApplicationIntro['actions']): ApplicationIntro['actions'] {
  return actions.filter(({ href, icon }) =>
    icon !== 'file' && !/^\/(?:resume(?:[/?#]|$)|assets\/resume\/)/.test(href));
}

/**
 * Splits an introduction into its paragraphs. Records write each paragraph as its own string,
 * so two strings in a row start a new paragraph unless a space already joins them.
 */
export function introParagraphs(children: readonly HomeNode[]): HomeNode[][] {
  const paragraphs: HomeNode[][] = [];
  let previous: HomeNode | undefined;
  for (const node of children) {
    const startsParagraph = previous === undefined ||
      (typeof previous === 'string' && typeof node === 'string' && /\S$/.test(previous) && /^\S/.test(node));
    if (startsParagraph) paragraphs.push([node]);
    else paragraphs[paragraphs.length - 1].push(node);
    previous = node;
  }
  return paragraphs;
}

export interface ApplicationFit {
  jobTitle: string;
  summary?: string;
  strengths: {
    text: string;
    why: string | null;
    resumeSection?: string;
  }[];
}

function parseApplicationFit(value: unknown): ApplicationFit | null {
  if (!record(value)) return null;
  const { jobTitle, summary, strengths } = value;
  if (!text(jobTitle, 110) || (summary !== undefined && !text(summary, 140)) ||
      !Array.isArray(strengths) ||
      strengths.length === 0 || strengths.length > 42) return null;
  const publicStrengths: ApplicationFit['strengths'] = [];
  for (const strength of strengths) {
    if (!record(strength)) return null;
    const { text: requirement, why, resumeSection } = strength;
    if (!text(requirement, 180) || (why !== null && !text(why)) ||
        (resumeSection !== undefined && !text(resumeSection, 110))) return null;
    publicStrengths.push({ text: requirement, why, resumeSection });
  }
  return { jobTitle, summary, strengths: publicStrengths };
}

export const applicationSlots = ['after-me', 'featured-evidence', 'before-contact'] as const;
export type ApplicationSlot = typeof applicationSlots[number];

export interface ApplicationSection {
  heading?: string;
  paragraphs?: string[];
  bullets?: string[];
  links?: { label: string; href: string }[];
}

export type ApplicationSections = Partial<Record<ApplicationSlot, ApplicationSection>>;

export interface ApplicationHomepage {
  mynetwork?: boolean;
  allowReferral?: boolean;
  code: string;
  fallback: string | null;
  intro: ApplicationIntro | null;
  fit?: ApplicationFit;
  sections?: ApplicationSections;
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown, max?: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && (max === undefined || value.length <= max);
}

function inline(node: unknown): node is HomeNode {
  return typeof node === 'string' && node.length <= 500 ||
    record(node) && (node['tag'] === 'strong' || node['tag'] === 'em' || node['tag'] === 'code') &&
    !('attrs' in node) && Array.isArray(node['children']) && node['children'].length === 1 &&
    text(node['children'][0], 160);
}

function introAction(action: unknown): action is ApplicationIntro['actions'][number] {
  return record(action) && text(action['label'], 62) && typeof action['href'] === 'string' &&
    (action['icon'] === 'arrow' || action['icon'] === 'file' || action['icon'] === 'mail') &&
    (/^\/(?![\/\\])[^\\\s\u0000-\u001f]*$/.test(action['href']) ||
      action['href'] === 'mailto:djamespoer@djamespoer.com');
}

export function parseApplicationIntro(value: unknown, network = false): ApplicationIntro | null {
  if (!record(value) || !text(value['title'], 116) || !text(value['subtitle'], 116) ||
      !Array.isArray(value['children']) || value['children'].length === 0 || value['children'].length > 12 ||
      !value['children'].every(inline) || !Array.isArray(value['actions']) ||
      value['actions'].length < (network ? 1 : 2) || value['actions'].length > 3 ||
      !value['actions'].every(introAction) ||
      new Set(value['actions'].map(action => action['href'])).size !== value['actions'].length) {
    return null;
  }
  return {
    title: value['title'],
    subtitle: value['subtitle'],
    children: value['children'].map(node => typeof node === 'string' ? node : { tag: node.tag, children: node.children }),
    actions: value['actions'].map(({ label, href, icon }) => ({ label, href, icon })),
  };
}

function parseSection(value: unknown): ApplicationSection | null {
  if (!record(value)) return null;
  const { heading, paragraphs, bullets, links } = value;
  if (heading !== undefined && !text(heading, 100)) return null;
  if (paragraphs !== undefined && (!Array.isArray(paragraphs) || paragraphs.length > 4 ||
    !paragraphs.every(item => text(item, 600)))) return null;
  if (bullets !== undefined && (!Array.isArray(bullets) || bullets.length > 8 ||
    !bullets.every(item => text(item, 220)))) return null;
  if (links !== undefined && (!Array.isArray(links) || links.length > 3 ||
    !links.every(link => record(link) && text(link['label'], 60) &&
      typeof link['href'] === 'string' &&
      /^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?(?:#[a-z][a-z0-9-]*)?$/.test(link['href']) &&
      !/^\/(?:api|account|sign-in|c-[a-z0-9]+)(?:[\/#]|$)/.test(link['href'])))) return null;
  if (!paragraphs?.length && !bullets?.length && !links?.length) return null;
  return {
    ...(heading ? { heading } : {}),
    ...(paragraphs?.length ? { paragraphs } : {}),
    ...(bullets?.length ? { bullets } : {}),
    ...(links?.length ? { links: links.map(({label, href}) => ({label, href})) } : {}),
  };
}

function parseSections(value: unknown): ApplicationSections | null {
  if (!record(value) || Object.keys(value).some(key => !applicationSlots.some(slot => slot === key)))
    return null;

  const result: ApplicationSections = {};
  for (const slot of applicationSlots) {
    if (value[slot] === undefined) continue;
    const section = parseSection(value[slot]);
    if (!section || (slot !== 'after-me' && !section.heading)) return null;
    result[slot] = section;
  }
  return result;
}

export function parseApplicationHomepage(value: unknown, code: string): ApplicationHomepage | null {
  if (!isCampaignId(code) || publishedHomepageCampaigns.includes(code) || !record(value) ||
      value['code'] !== code || (value['fallback'] !== null &&
      (typeof value['fallback'] !== 'string' || !publishedHomepageCampaigns.includes(value['fallback'])))) {
    return null;
  }
  const intro = value['intro'] === null ? null : parseApplicationIntro(value['intro'], value['mynetwork'] === true);
  if (!intro && value['intro'] !== null) return null;
  const rawFit = value['fit'];
  const fit = rawFit === undefined ? undefined : parseApplicationFit(rawFit);
  if (rawFit !== undefined && (!fit || !intro)) return null;
  const rawSections = value['sections'];
  const sections = rawSections === undefined ? undefined : parseSections(rawSections);
  if (rawSections !== undefined && !sections) return null;
  return {
    code, fallback: value['fallback'], intro,
    ...(value['mynetwork'] === true ? { mynetwork: true, allowReferral: value['allowReferral'] === true } : {}),
    ...(fit ? { fit } : {}),
    ...(sections && Object.keys(sections).length ? { sections } : {}),
  };
}
