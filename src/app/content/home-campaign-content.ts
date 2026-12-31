import { applicationCardScriptId, parseApplicationHomepage } from './application-intro';
import { defaultHomeContent } from './home-content';
import { audienceRoute, homepageApplicationFallbacks, referralCardPath } from './campaign-path';
import type { HomeContent, HomeNode } from './home-content';
import type { ApplicationSection, ApplicationSections } from './application-intro';

const loaders: Readonly<Record<string, () => Promise<{ default: HomeContent }>>> = {
  'c-k7m2': () => import('../../../content/pages/home-c-k7m2.json'),
  'c-r4v8': () => import('../../../content/pages/home-c-r4v8.json'),
  'c-t6q3': () => import('../../../content/pages/home-c-t6q3.json'),
  'c-m9x2': () => import('../../../content/pages/home-c-m9x2.json'),
  'c-p3h7': () => import('../../../content/pages/home-c-p3h7.json'),
  'c-w8n4': () => import('../../../content/pages/home-c-w8n4.json'),
};

export async function loadHomepageCampaign(id: string, document?: Document): Promise<HomeContent | null> {
  const script = document?.getElementById(applicationCardScriptId);
  // A referral page names its card by code only, so its record comes from the server.
  const isReferral = !!script && !script.textContent && script.dataset['code'] === id;
  if (!script?.textContent && !isReferral) return loadRole(id);
  try {
    const record: unknown = isReferral ? await fetchReferralCard(id) : JSON.parse(script!.textContent!);
    const page = parseApplicationHomepage(record, id);
    if (!page) return loadRole(id);
    const fallback = (page.fallback ? await loadRole(page.fallback) : null) ?? defaultHomeContent;
    return {
      ...fallback,
      ...(page.intro ? {
        hasApplicationIntro: true,
        cardRoute: page.code,
        ...(page.mynetwork ? { mynetwork:true, allowReferral:page.allowReferral } : {}),
        applicationFit: page.fit,
        intro: { ...fallback.intro, ...page.intro },
      } : {}),
      ...(page.sections ? {
        afterMe: sectionNodes(page.sections['after-me']),
        body: placeSections(fallback.body, page.sections),
      } : {}),
    };
  } catch {
    return loadRole(id);
  }
}

async function fetchReferralCard(code: string): Promise<unknown> {
  const response = await fetch(referralCardPath + code);
  if (!response.ok) throw new Error('Referral card unavailable: ' + response.status);
  return response.json();
}

function sectionNodes(section?: ApplicationSection): HomeNode[] {
  if (!section) return [];
  return [
    ...(section.heading ? [{ tag: 'h2', children: [section.heading] }] : []),
    ...(section.paragraphs ?? []).map(text => ({ tag: 'p', children: [text] })),
    ...(section.bullets?.length ? [{
      tag: 'ul',
      children: section.bullets.map(text => ({ tag: 'li', children: [text] })),
    }] : []),
    ...(section.links ?? []).map(({ label, href }) => ({
      tag: 'p',
      children: [{ tag: 'a', attrs: { href }, children: [label] }],
    })),
  ];
}

function placeSections(body: HomeNode[], sections: ApplicationSections): HomeNode[] {
  return body.flatMap(node => {
    if (typeof node === 'string' || node.tag !== 'slot') return [node];
    const name = node.attrs?.['name'];
    if (name !== 'featured-evidence' && name !== 'before-contact') return [];
    const children = sectionNodes(sections[name]);
    return children.length ? [{ tag: 'section', attrs: { class: 'campaign-section', applicationBlock: name }, children }] : [];
  });
}

async function loadRole(id: string): Promise<HomeContent | null> {
  try {
    const viewId = homepageApplicationFallbacks[id] ?? id;
    // Audience card copy is its own chunk, fetched only when one of those routes opens.
    const audience = audienceRoute(viewId)
      ? (await import('./resume-cards')).resumeAudienceCard(viewId)
      : undefined;
    if (audience) {
      const base = audience.fallback ? await loadRole(audience.fallback) : defaultHomeContent;
      const content = base ?? defaultHomeContent;
      return {
        ...content,
        viewId: audience.code,
        hasAudienceIntro: true,
        cardRoute: audience.code,
        intro: {
          ...content.intro,
          title: audience.title,
          subtitle: 'Design, engineering, and accessibility',
          children: [audience.intro],
        },
        applicationFit: {
          jobTitle: audience.jobTitle ?? audience.title,
          summary: `${audience.strengths.length} ways I can contribute right away`,
          strengths: audience.strengths,
        },
      };
    }
    const load = loaders[viewId];
    return load ? { ...(await load()).default, viewId } : null;
  } catch {
    // The default homepage remains available when a campaign asset cannot load.
    return null;
  }
}
