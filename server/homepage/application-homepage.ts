import {
  applicationCardScriptId,
  applicationProofActions,
  applicationRecordMaxBytes,
  applicationSlots,
  defaultApplicationFitSummary,
  introParagraphs,
  parseApplicationHomepage,
  type ApplicationFit,
  type ApplicationSection,
} from '../../src/app/content/application-intro';
import type { HomeNode } from '../../src/app/content/home-content';
import { PROFESSIONAL_NAME, SITE_ORIGIN } from '../../src/app/content/public-pages';
import { campaignDestination, homepageApplicationFallbacks, homepageCanonicalPath, localCampaignHref, publishedHomepageCampaigns } from '../../src/app/content/campaign-path';
import type { IconData } from '../../src/app/components/icon/icon';
import { briefcaseBusinessIcon } from '../../src/app/components/icon/icons/briefcase-business';
import { listChecksIcon } from '../../src/app/components/icon/icons/list-checks';
import { mailIcon } from '../../src/app/components/icon/icons/mail';
import { printerIcon } from '../../src/app/components/icon/icons/printer';
import { chevronDownIcon } from '../../src/app/components/icon/icons/chevron-down';

export interface ApplicationHomepageBucket {
  get(key: string): Promise<{ size: number; text(): Promise<string> } | null>;
}

const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, character => entities[character]);

function inlineHtml(nodes: readonly HomeNode[]): string {
  return nodes.map(node => {
    if (typeof node === 'string') return escapeHtml(node);
    const tag = node.tag;
    return ['strong', 'em', 'code'].includes(tag)
      ? '<' + tag + '>' + inlineHtml(node.children) + '</' + tag + '>'
      : inlineHtml(node.children);
  }).join('');
}

function iconHtml(icon: IconData, scope: string, classes = ''): string {
  const shapes = icon.shapes.map(({ tag, ...attributes }) =>
    '<' + tag + Object.entries(attributes).map(([name, value]) =>
      ' ' + name + '="' + escapeHtml(value) + '"').join('') + ' />',
  );
  return '<svg' + scope + ' class="' + classes + '" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + shapes.join('') + '</svg>';
}

function fitHtml(fit: ApplicationFit, scope: string): string {
  const evidence = fit.strengths.map(({ text, why, resumeSection }) =>
    '<li' + scope + '><strong>' + escapeHtml(text) + '</strong>' +
    (why ? '<p' + scope + '>' + escapeHtml(why) + '</p>' : '') +
    (resumeSection ? '<p' + scope + '><small>In the submitted r\u00e9sum\u00e9: ' + escapeHtml(resumeSection) + '</small></p>' : '') +
    '</li>',
  );
  return '<summary' + scope + '>' + iconHtml(listChecksIcon, scope, 'action-icon') +
    '<h3' + scope + '>' + escapeHtml(fit.summary ?? defaultApplicationFitSummary) + '</h3>' +
    iconHtml(chevronDownIcon, scope, 'action-icon disclosure-chevron') +
    '</summary><ul' + scope + ' class="disclosure-content">' + evidence.join('') + '</ul>' +
    '<button type="button" class="icon-control home-profile__print home-profile__print--bottom" aria-label="Click to Print" title="Click to Print">' +
    iconHtml(printerIcon, scope, 'action-icon') + '</button>';
}

function sectionHtml(section: ApplicationSection): string {
  return [
    section.heading ? '<h2>' + escapeHtml(section.heading) + '</h2>' : '',
    ...(section.paragraphs ?? []).map(text => '<p>' + escapeHtml(text) + '</p>'),
    section.bullets?.length
      ? '<ul>' + section.bullets.map(text => '<li>' + escapeHtml(text) + '</li>').join('') + '</ul>'
      : '',
    ...(section.links ?? []).map(({ label, href }) =>
      '<p><a href="' + escapeHtml(href) + '">' + escapeHtml(label) + '</a></p>'),
  ].join('');
}

export async function applicationHomepageResponse(
  request: Request,
  code: string,
  assets: { fetch(request: Request): Promise<Response> },
  bucket?: ApplicationHomepageBucket,
): Promise<Response | null> {
  if (!bucket || publishedHomepageCampaigns.includes(code)) return null;
  try {
    const object = await bucket.get(code + '.json');
    if (!object || object.size > applicationRecordMaxBytes) return null;
    const page = parseApplicationHomepage(JSON.parse(await object.text()), code);
    if (!page || (page.intro === null && !page.sections && homepageApplicationFallbacks[code] === page.fallback)) return null;

    const canonicalPath = homepageCanonicalPath(page.fallback);
    const shell = await assets.fetch(new Request(new URL(canonicalPath, request.url), { method: request.method }));
    if (!shell.ok) return null;
    const headers = new Headers(shell.headers);
    for (const name of ['Content-Length', 'Content-Encoding', 'ETag', 'Last-Modified', 'X-Robots-Tag']) {
      headers.delete(name);
    }
    headers.set('Content-Type', 'text/html; charset=utf-8');
    headers.set('Cache-Control', 'no-store');
    // Per-application and referral cards are shared by link, never found by search.
    headers.set('X-Robots-Tag', 'noindex');
    if (request.method === 'HEAD') return new Response(null, { headers });

    const canonical = SITE_ORIGIN + canonicalPath;
    const url = new URL(request.url);
    const route = url.pathname + url.search;
    const json = JSON.stringify(page).replaceAll('<', '\\u003c');
    const rewrite = new HTMLRewriter()
      .on('head', { element: head => head.append(
        '<script type="application/json" id="' + applicationCardScriptId + '" data-code="' + code + '">' + json + '</script>',
        { html: true },
      ) })
      .on('link[rel="canonical"]', { element: link => link.setAttribute('href', canonical) })
      .on('meta[property="og:url"]', { element: meta => meta.setAttribute('content', canonical) })
      .on('.site-header__home', { element: link => link.setAttribute('href', route) })
      // The fallback route has different hydration data. Start Angular from the employer path.
      .on('app-root', { element: root => root.setAttribute('data-application-homepage', '') });

    // Links keep the employer's code, as they do once Angular starts.
    const cardHref = (href: string) =>
      href.startsWith('#') ? route + href
        : href.startsWith('/') ? localCampaignHref(campaignDestination(url, new URL(href, url)))
        : href;

    if (page.intro) {
      const intro = page.intro;
      const fit = page.fit;
      const [firstParagraph, ...laterParagraphs] = introParagraphs(intro.children).map(inlineHtml);
      let scope = '';
      rewrite
        // The tailored card's wrapper carries its validated routing code, as MeCard binds it.
        .on('section.home-profile', { element: section => section.setAttribute('id', page.code) })
        // The card's own children carry its style scope; the section carries the homepage's.
        .on('.home-profile > h1', { element(heading) {
          const attribute = Array.from(heading.attributes).find(([name]) => /^_ngcontent-[a-z0-9-]+$/i.test(name));
          if (attribute) scope = ' ' + attribute[0];
        } })
        .on('.home-profile h1 small', { element: title => {
          if (fit) title.setInnerContent(fit.jobTitle);
        } })
        .on('.home-profile > .home-profile__subtitle', { element: heading =>
          heading.setInnerContent(intro.title === PROFESSIONAL_NAME ? intro.subtitle : intro.title) })
        .on('.home-profile > p', { element: paragraph => {
          paragraph.setInnerContent(firstParagraph, { html: true });
          paragraph.after(laterParagraphs.map(html => '<p' + scope + '>' + html + '</p>').join(''), { html: true });
        } })
        .on('.home-profile > .disclosure', { element: disclosure => {
          if (fit) disclosure.setInnerContent(fitHtml(fit, scope), { html: true });
        } })
        .on('.home-profile > .profile-actions', { element: nav => {
          const actions = applicationProofActions(intro.actions).map(({ href, label, icon }) =>
            '<a' + scope + ' class="' + icon + '" href="' + escapeHtml(cardHref(href)) + '">' +
            iconHtml(icon === 'mail' ? mailIcon : briefcaseBusinessIcon, scope) +
            ' ' + escapeHtml(label) + '</a>',
          );
          nav.setInnerContent(actions.join(''), { html: true });
        } });
    } else {
      rewrite.on('.profile-actions a[href$="#current-work"]', { element: link =>
        link.setAttribute('href', route + '#current-work') });
    }

    for (const slot of applicationSlots) {
      const section = page.sections?.[slot];
      if (!section) continue;
      const tag = slot === 'after-me' ? 'div' : 'section';
      const classes = slot === 'after-me' ? 'home-application-content editorial-content' : 'campaign-section';
      rewrite.on('[data-application-slot="' + slot + '"]', { element: placeholder =>
        placeholder.replace('<' + tag + ' class="' + classes + '">' + sectionHtml(section) + '</' + tag + '>', { html: true }) });
    }
    return rewrite.transform(new Response(shell.body, { headers }));
  } catch {
    return null;
  }
}
