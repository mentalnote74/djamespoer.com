import {
  applicationCardScriptId,
  applicationFitHeading,
  applicationProofActions,
  applicationRecordMaxBytes,
  applicationSlots,
  introParagraphs,
  parseApplicationHomepage,
  type ApplicationFit,
  type ApplicationHomepage,
  type ApplicationSection,
} from '../../src/app/content/application-intro';
import { referralSubtitlePrefix } from '../../src/app/features/referrals/referrals-contract';
import { RESUME_AUDIENCE_CARDS } from '../../src/app/content/resume-cards';
import type { HomeNode } from '../../src/app/content/home-content';
import { PROFESSIONAL_NAME, SITE_ORIGIN } from '../../src/app/content/public-pages';
import { applicationKeyPath, campaignDestination, isCampaignId, homepageApplicationFallbacks, homepageCanonicalPath, localCampaignHref, publishedHomepageCampaigns, referralCardPath } from '../../src/app/content/campaign-path';
import type { IconData } from '../../src/app/components/icon/icon';
import { briefcaseBusinessIcon } from '../../src/app/components/icon/icons/briefcase-business';
import { listChecksIcon } from '../../src/app/components/icon/icons/list-checks';
import { mailIcon } from '../../src/app/components/icon/icons/mail';
import { fileTextIcon } from '../../src/app/components/icon/icons/file-text';
import { userPlusIcon } from '../../src/app/components/icon/icons/user-plus';
import { printerIcon } from '../../src/app/components/icon/icons/printer';
import { chevronDownIcon } from '../../src/app/components/icon/icons/chevron-down';
import { applicationKey } from './application-key';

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

function fitHtml(fit: ApplicationFit, scope: string, cardTitle?: string): string {
  const evidence = fit.strengths.map(({ text, why, resumeSection }) =>
    '<li' + scope + '><strong>' + escapeHtml(text) + '</strong>' +
    (why ? '<p' + scope + '>' + escapeHtml(why) + '</p>' : '') +
    (resumeSection ? '<p' + scope + '><small>In the submitted r\u00e9sum\u00e9: ' + escapeHtml(resumeSection) + '</small></p>' : '') +
    '</li>',
  );
  return '<summary' + scope + '>' + iconHtml(listChecksIcon, scope, 'action-icon') +
    '<h3' + scope + '>' + escapeHtml(applicationFitHeading(fit, cardTitle)) + '</h3>' +
    iconHtml(chevronDownIcon, scope, 'action-icon disclosure-chevron') +
    '</summary><ul' + scope + ' class="disclosure-content">' + evidence.join('') + '</ul>' +
    '<button type="button" class="icon-control home-profile__print home-profile__print--bottom" aria-label="Click to Print" title="Click to Print">' +
    iconHtml(printerIcon, scope, 'action-icon') + '</button>';
}

function sectionHtml(section: ApplicationSection, destination?: (href: string) => string): string {
  return [
    section.heading ? '<h2>' + escapeHtml(section.heading) + '</h2>' : '',
    ...(section.paragraphs ?? []).map(text => '<p>' + escapeHtml(text) + '</p>'),
    section.bullets?.length
      ? '<ul>' + section.bullets.map(text => '<li>' + escapeHtml(text) + '</li>').join('') + '</ul>'
      : '',
    ...(section.links ?? []).map(({ label, href }) =>
      '<p><a href="' + escapeHtml(destination ? destination(href) : href) + '">' + escapeHtml(label) + '</a></p>'),
  ].join('');
}

async function readApplication(bucket: ApplicationHomepageBucket, code: string): Promise<ApplicationHomepage | null> {
  const object = await bucket.get(code + '.json');
  if (!object || object.size > applicationRecordMaxBytes) return null;
  return parseApplicationHomepage(JSON.parse(await object.text()), code);
}

const isReferralCard = (page: ApplicationHomepage) =>
  !!page.intro?.subtitle.startsWith(referralSubtitlePrefix);

/** "Referred by Pat Lee (pat@example.com)" becomes "Referred by ••• ••• (•••@•••••••.•••)". */
const maskedSender = (subtitle: string) =>
  referralSubtitlePrefix + subtitle.slice(referralSubtitlePrefix.length).replace(/[^\s@.()]/gu, '\u2022');

/** Serves one referral card's record to the app by its code. Employer records are never served here. */
export async function referralCardResponse(request: Request, bucket?: ApplicationHomepageBucket): Promise<Response> {
  const headers = { 'Cache-Control': 'no-store' };
  if (request.method !== 'GET')
    return new Response('Method not allowed', { status: 405, headers: { ...headers, Allow: 'GET' } });
  const code = new URL(request.url).pathname.slice(referralCardPath.length);
  try {
    const page = bucket && isCampaignId(code) ? await readApplication(bucket, code) : null;
    if (page && isReferralCard(page)) return Response.json(page, { headers });
  } catch {
    // A damaged record is reported as missing, like the page itself.
  }
  return Response.json({ error: 'not_found' }, { status: 404, headers });
}

/** The reporting key for a visit that lands on a tagged inner page. Same rule as the card itself. */
export async function applicationKeyResponse(request: Request, bucket?: ApplicationHomepageBucket): Promise<Response> {
  const headers = { 'Cache-Control': 'no-store' };
  if (request.method !== 'GET')
    return new Response('Method not allowed', { status: 405, headers: { ...headers, Allow: 'GET' } });
  const code = new URL(request.url).pathname.slice(applicationKeyPath.length);
  try {
    const page = bucket && isCampaignId(code) ? await readApplication(bucket, code) : null;
    if (page && !isReferralCard(page)) return Response.json({ key: await applicationKey(code) }, { headers });
  } catch {
    // A damaged record is reported as missing, like the page itself.
  }
  return Response.json({ error: 'not_found' }, { status: 404, headers });
}

async function applicationAttributionMeta(code: string): Promise<string> {
  try {
    const key = await applicationKey(code);
    return '<meta id="application-attribution" name="application-attribution" content="' + key + '">';
  } catch {
    return ''; // Analytics must never prevent a card from loading.
  }
}

export async function applicationHomepageResponse(
  request: Request,
  code: string,
  assets: { fetch(request: Request): Promise<Response> },
  bucket?: ApplicationHomepageBucket,
): Promise<Response | null> {
  if (!bucket || publishedHomepageCampaigns.includes(code)) return null;
  try {
    const page = await readApplication(bucket, code);
    if (!page || (page.intro === null && !page.sections && homepageApplicationFallbacks[code] === page.fallback)) return null;

    // A résumé audience already has its own bullets. Start with the underlying
    // role shell so selecting Thingamajob never flashes that audience's list.
    const audience = page.mynetwork && RESUME_AUDIENCE_CARDS.find(card => card.code === page.fallback);
    const shellPath = '/' + ((audience ? audience.fallback : page.fallback) ?? '');
    const shell = await assets.fetch(new Request(new URL(shellPath, request.url), { method: request.method }));
    if (!shell.ok) return null;
    const headers = new Headers(shell.headers);
    for (const name of ['Content-Length', 'Content-Encoding', 'ETag', 'Last-Modified', 'X-Robots-Tag']) {
      headers.delete(name);
    }
    headers.set('Content-Type', 'text/html; charset=utf-8');
    headers.set('Cache-Control', 'no-store');
    if (page.mynetwork) {
      headers.set('X-Robots-Tag', 'noindex, nofollow');
      headers.set('Referrer-Policy', 'no-referrer');
    }
    if (request.method === 'HEAD') return new Response(null, { headers });

    const canonical = SITE_ORIGIN + homepageCanonicalPath(page.fallback);
    const url = new URL(request.url);
    const route = url.pathname + url.search;
    // A referral page carries only its code. The sender's name and email are looked up from it.
    const referral = isReferralCard(page);
    const json = referral ? '' : JSON.stringify(page).replaceAll('<', '\\u003c');
    // Only a resolved, non-referral application gets a reporting key. The private
    // archive can reproduce it without sending a working card URL to Google.
    const attribution = referral ? '' : await applicationAttributionMeta(code);
    const rewrite = new HTMLRewriter()
      .on('head', { element: head => head.append(
        '<script type="application/json" id="' + applicationCardScriptId + '" data-code="' + code + '">' + json + '</script>' +
        (referral ? '<script src="/js/referral-card.js" defer fetchpriority="low"></script>' : attribution),
        { html: true },
      ) })
      .on('link[rel="canonical"]', { element: link => link.setAttribute('href', canonical) })
      .on('meta[property="og:url"]', { element: meta => meta.setAttribute('content', canonical) })
      // The default homepage describes itself as the site root, which this page isn't.
      .on('script#portfolio-structured-data', { element: script => { script.remove(); } })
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
          heading.setInnerContent(referral ? maskedSender(intro.subtitle)
            : intro.title === PROFESSIONAL_NAME ? intro.subtitle : intro.title) })
        .on('.home-profile > p', { element: paragraph => {
          paragraph.setInnerContent(firstParagraph, { html: true });
          paragraph.after(laterParagraphs.map(html => '<p' + scope + '>' + html + '</p>').join(''), { html: true });
        } })
        .on('.home-profile > .disclosure', { element: disclosure => {
          if (fit) disclosure.setInnerContent(fitHtml(fit, scope, page.intro?.title), { html: true });
        } })
        .on('.home-profile > .profile-actions', { element: nav => {
          const links = page.mynetwork ? intro.actions : applicationProofActions(intro.actions);
          const actions = links.map(({ href, label, icon }) =>
            '<a' + scope + ' class="' + icon + '" href="' + escapeHtml(cardHref(href)) + '">' +
            iconHtml(icon === 'mail' ? mailIcon : icon === 'file' ? fileTextIcon : briefcaseBusinessIcon, scope) +
            ' ' + escapeHtml(label) + '</a>',
          );
          if (page.mynetwork && page.allowReferral !== false) {
            actions.push('<button' + scope + ' type="button" class="refer" aria-controls="referral-panel" aria-expanded="false">' +
              iconHtml(userPlusIcon, scope) + ' Refer James</button>');
          }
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
        placeholder.replace('<' + tag + ' class="' + classes + '">' +
          sectionHtml(section, page.mynetwork ? cardHref : undefined) + '</' + tag + '>', { html: true }) });
    }
    return rewrite.transform(new Response(shell.body, { headers }));
  } catch {
    // Fall through to the public homepage if the application cannot be served.
    return null;
  }
}
