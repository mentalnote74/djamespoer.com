import { publicEventParameters } from './public-event-parameters';
import { ApplicationVisit } from './application-visit';
import { analyticsConsent, INTERNAL_BROWSER_KEY } from './analytics-preferences';
import { DOCUMENT } from '@angular/common';
import {
  applicationCardScriptId,
  analyticsCampaign, sourceLabel,
  applicationKeyPath,
  campaignCode,
  homepageCampaignId,
  publishedHomepageCampaigns,
  roleDimensions,
  routedHomepageCampaigns,
} from '../content/campaign-path';
import { DestroyRef, Injectable, inject } from '@angular/core';
import { NavigationEnd, NavigationStart, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { PUBLIC_PAGES, publicPageForPath, SITE_ORIGIN } from '../content/public-pages';
import { JOURNAL_DATES } from '../generated/journal-routes';
import { PORTFOLIO_SLIDES } from '../content/portfolio-slides';
export type Location =
  | 'primary-navigation'
  | 'hero'
  | 'home-thingamajob'
  | 'page-content'
  | 'footer'
  | 'carousel'
  | 'rigby'
  | 'coffee-drawer';
export type Source =
  | 'navigation'
  | 'homepage'
  | 'work'
  | 'case-study'
  | 'carousel'
  | 'hero'
  | 'page-content'
  | 'thingamajob-brief'
  | 'footer';
export type Slide =
  | 'engineering'
  | 'ux'
  | 'accessibility'
  | 'ai'
  | 'impact'
  | 'big-dumb-bass'
  | 'shady-white-van'
  | 'the-tyranny-of-good-enough'
  | 'flex-hero';
export const PUBLIC_ROUTES = PUBLIC_PAGES.map((page) => '/' + page.path);
type PublicPath = `/${string}`;
type NavigationMethod =
  'initial' | 'header' | 'carousel' | 'in-page' | 'rigby' | 'hero' | 'footer' | 'history' | 'route';
interface LinkContext {
  source_page: string;
  destination_path?: string;
  navigation_method: NavigationMethod;
  slide_id?: string;
  location: Location;
}

type CoffeeTestSet = 'mobile' | 'desktop' | 'all';
/** SCRUM-218 v2: chosen from the visitor's connection, or by the visitor in the prompt. */
type TestSource = 'connection' | 'prompt';
export type CoffeeScoreParameter = `${'visitor' | 'james'}_${'mobile' | 'desktop'}_${
  'performance' | 'accessibility' | 'best_practices' | 'seo'}`;
/** SCRUM-250: which share control was used; never the shared URL or any account. */
export type ShareNetwork = 'native' | 'linkedin' | 'bluesky' | 'x' | 'facebook' | 'copy';
type Employer = 'djamespoer' | 'exl' | 'ips' | 'tcc' | 'dr';
/** SCRUM-281: where a hiring brief is shown. The live widget, a shared brief page, or the sample. */
export type BriefSurface = 'widget' | 'brief' | 'sample';
/**
 * The retired short form, each /resume version's id from content/resume/versions.json,
 * or the per-job PDF the brief builds. The event allowlist holds the exact values.
 */
type ResumeAsset = string;
type Common = { location: Location };
type HomepagePollContext = Common & {
  view_id: string;
  content_revision: string;
  placement_id: string;
  poll_revision: string;
};
type AzExperimentContext = Common & { revision: string; variant: 'A' | 'Z'; question_id: string };
export interface EventParameters {
  fit_open: Common;
  card_print_click: Common;
  referral_panel_open: Common;
  az_variant_view: Omit<AzExperimentContext, 'question_id'>;
  az_test_assigned: AzExperimentContext;
  az_poll_exposure: AzExperimentContext;
  az_poll_answer: AzExperimentContext & { answer_id: string };
  homepage_block_exposure: Common & { block_id: string };
  homepage_poll_exposure: HomepagePollContext;
  homepage_poll_answer: HomepagePollContext & { question_id: string; answer_id: string };
  rigby_encounter: Common & {
    action: 'shown' | 'fed' | 'dismissed' | 'enabled' | 'brought_back' | 'saved_off';
    surface?: 'encounter' | 'companion' | 'greeting';
  };
  rigby_play: Common & { action: 'play' | 'sit' | 'shake' | 'beg' | 'roll' | 'meet' };
  rigby_cookie: Common & { action: 'collected' | 'fed'; cookie_id: string; cookie_flavor: number };
  resume_download: Common & {
    asset_name: ResumeAsset;
    resume_id: ResumeAsset;
    surface?: BriefSurface;
  };
  /** SCRUM-281 hiring-brief events. Finite values only: never the link, role or company. */
  thingamajob_sample_open: Common;
  brief_share: Common & { method: 'clipboard' | 'manual' };
  brief_open: Common & { state: 'active' | 'expired' };
  brief_contact: Common & { surface: BriefSurface };
  contact_click: Common & { contact_method: 'email' };
  thingamajob_open: Common & { source: Source; destination_path: '/thingamajob' };
  case_study_open: Common & ({ employer: Employer; source: Source } | { source: 'thingamajob-brief'; employer?: Employer });
  work_open: Common & { employer: Employer; source: Source };
  carousel_exposure: Common & { slide: 'shady-white-van' };
  external_project_click: Common & { project: 'shady-white-van' };
  carousel_cta_click: Common & { slide: string; destination: PublicPath };
  navigation_click: Common & { destination_path: PublicPath };
  cookie_settings_open: Common;
  external_profile_click: Common & {
    profile: 'linkedin' | 'github' | 'x' | 'facebook' | 'bluesky';
  };
  evaluation_input_selected: Common & { input_method: 'text' | 'url' | 'file' };
  evaluation_file_selected: Common & { input_method: 'file' };
  evaluation_input_prepared: Common & { input_method: 'text' | 'url' | 'file' };
  evaluation_submitted: Common & { input_method: 'text' | 'url' | 'file' };
  evaluation_completed: Common & { input_method: 'text' | 'url' | 'file' };
  evaluation_failed: Common & {
    input_method: 'text' | 'url' | 'file';
    failure_stage?: 'input' | 'evaluation';
  };
  evaluation_result_viewed: Common & { input_method: 'text' | 'url' | 'file' };
  /** SCRUM-197 (James's direction): the posting's identity and James's fit score. */
  evaluation_job_details: Common & {
    evaluation_id: string;
    job_title: string;
    company: string;
    met: number;
  };
  /** SCRUM-197: the raw job text, in order, at GA's 100-character parameter limit. */
  evaluation_job_text: Common & {
    evaluation_id: string;
    chunk_index: number;
    chunk_count: number;
    job_text: string;
  };
  evidence_view: Common & {
    evidence:
      'engineering' | 'ux-product' | 'accessibility' | 'ai' | 'impact' | 'buildometer' | 'creative';
  };
  case_study_view: Common & { employer: Employer };
  /** SCRUM-47 Lighthouse coffee challenge. `site_host` is a hostname only, never a path or query. */
  coffee_open: Common;
  coffee_submitted: Common & {
    site_host: string;
    site_url: string;
    test_set: CoffeeTestSet;
    test_source: TestSource;
  };
  coffee_solo_scan: Common & {
    trigger: 'button' | 'own_url';
    test_set: CoffeeTestSet;
    test_source: TestSource;
  };
  /** SCRUM-218: the visitor reran with a chosen test set. */
  coffee_retest: Common & { test_set: CoffeeTestSet; site_url?: string };
  /** SCRUM-216: head-to-head tally and every category score per test. Never an average. */
  coffee_result: Common & {
    verdict: 'visitor_buys' | 'james_buys' | 'tie' | 'solo';
    test_set: CoffeeTestSet;
    test_source: TestSource;
    site_host?: string;
    site_url?: string;
    matchups_won_visitor?: number;
    matchups_won_james?: number;
    matchups_tied?: number;
  } & Partial<Record<CoffeeScoreParameter, number>>;
  coffee_error: Common & {
    error_type:
      | 'invalid_url'
      | 'unreachable'
      | 'rate_limited'
      | 'timeout'
      | 'browser_quota'
      | 'runner_unavailable'
      | 'psi_down'
      | 'self_failed'
      | 'test_mismatch';
    site_host?: string;
    site_url?: string;
  };
  /** SCRUM-158 section 7: tip events never carry an amount, note, session ID, name or email. */
  tip_start: Common;
  tip_completed: Common;
  /** SCRUM-252: the sign-in method only, never anything that identifies a person. */
  sign_in: Common & { method: 'passkey' | 'email' };
  sign_up: Common & { method: 'passkey' | 'email' };
  tip_cancelled: Common;
  article_share: Common & { network: ShareNetwork };
  /** SCRUM-417 "Refer James": counts only. Never the referrer, recipient, role, note or code. */
  refer_open: Common;
  referral_created: Common;
  referral_share: Common & { network: 'native' | 'copy' };
  /** SCRUM-299 Speedreader: finite actions, speed and a coarse progress band. Never text. */
  speed_reader: Common & {
    action: 'open' | 'start' | 'pause' | 'rewind' | 'speed' | 'complete' | 'exit' | 'return';
    reading_speed?: string;
    reading_progress?: '0-25' | '25-50' | '50-75' | '75-100';
  };
  coffee_book_click: Common & {
    verdict: 'visitor_buys' | 'james_buys' | 'tie' | 'no_verdict' | 'solo';
    site_host?: string;
    site_url?: string;
  };
}
export function publicPath(path: string): PublicPath | '/other' {
  // Shared-link tokens are bearer credentials. Attribute events to the public product page.
  if (path.startsWith('/thingamajob/brief/')) return '/thingamajob';
  if (homepageCampaignId(path.split(/[?#]/, 1)[0])) return '/';
  if (/^\/a-z\/?(?:[?#]|$)/.test(path)) return '/a-z';
  const page = publicPageForPath(path);
  if (
    !page ||
    (page.path.startsWith('product-journal/') &&
      !JOURNAL_DATES.includes(page.path.slice('product-journal/'.length)))
  )
    return '/other';
  return ('/' + page.path) as PublicPath;
}
// External campaign values only; never forward arbitrary queries, fragments or entered URLs.

@Injectable({ providedIn: 'root' })
export class PublicAnalytics {
  private readonly visit = new ApplicationVisit();
  private readonly document = inject(DOCUMENT);
  private previousPage: string | null = null;
  private previousView: string | null = null;
  private pageMethod: NavigationMethod = 'initial';
  private pendingLink: LinkContext | null = null;
  private activeLink: LinkContext | null = null;
  /** Set while a tagged inner-page landing waits for its reporting key. Later pages queue behind it. */
  private landing: Promise<void> | null = null;
  private landingKey: string | null = null;
  constructor() {
    const click = (event: Event) => this.navigationClick(event as MouseEvent);
    // Route links only, including authored HTML: no blanket button/pointer tracking.
    this.document.addEventListener?.('click', click, true);
    this.document.addEventListener?.('auxclick', click, true);
    inject(DestroyRef).onDestroy(() => {
      this.document.removeEventListener?.('click', click, true);
      this.document.removeEventListener?.('auxclick', click, true);
    });
    // Reuse Angular navigation completion: a clicked link alone is not a page view.
    inject(Router, { optional: true })
      ?.events.pipe(takeUntilDestroyed())
      .subscribe((event) => {
        if (event instanceof NavigationStart) {
          this.pageMethod =
            this.previousPage === null
              ? 'initial'
              : event.navigationTrigger === 'popstate'
                ? 'history'
                : this.pendingLink?.destination_path === publicPath(event.url)
                  ? this.pendingLink.navigation_method
                  : 'route';
          this.pendingLink = null;
        }
        if (!(event instanceof NavigationEnd)) return;
        const url = event.urlAfterRedirects;
        const code = this.previousPage === null && !this.landing ? this.unverifiedCode(url) : null;
        if (code) this.landing = this.verifyLanding(code);
        if (this.landing) this.landing = this.landing.then(() => this.completedPage(url));
        else this.completedPage(url);
      });
  }
  /** The application code on a tagged inner page. A card page already carries its own key. */
  private unverifiedCode(url: string): string | null {
    const destination = new URL(url, SITE_ORIGIN);
    const code = campaignCode(destination);
    if (!code || sourceLabel(code) || homepageCampaignId(destination.pathname) || publishedHomepageCampaigns.includes(code)) return null;
    try {
      return this.enabled() ? code : null;
    } catch {
      return null;
    }
  }
  /** An unknown code, a referral card or a slow reply leaves the page view without an application. */
  private async verifyLanding(code: string): Promise<void> {
    try {
      const response = await fetch(applicationKeyPath + code, { signal: AbortSignal.timeout(3000) });
      if (response.ok) this.landingKey = (await response.json()).key ?? null;
    } catch {
      /* Attribution is optional. */
    }
  }
  private completedPage(url: string): void {
    if (!this.pageView(url)) return;
    const path = url.split(/[?#]/)[0].replace(/\/$/, '');
    const evidence = [
      'engineering',
      'ux-product',
      'accessibility',
      'ai',
      'impact',
      'buildometer',
      'creative',
    ] as const;
    const page = evidence.find((item) => path === '/' + item);
    if (page) this.track('evidence_view', { location: 'page-content', evidence: page }, path);
    const employer = /^\/(?:work|case-studies)\/(djamespoer|exl|ips|tcc|dr)$/.exec(
      path,
    )?.[1] as Employer | undefined;
    if (employer) this.track('case_study_view', { location: 'page-content', employer }, path);
  }
  private navigationClick(event: MouseEvent): void {
    if (!event.isTrusted || (event.type === 'auxclick' ? event.button !== 1 : event.button !== 0))
      return;
    try {
      const control = (event.target as Element | null)?.closest?.(
        'section.home-profile > details:not([open]) > summary, .home-profile__print, .profile-actions .refer[aria-expanded="false"]',
      );
      if (control?.matches?.('summary') && event.type === 'click') this.track('fit_open', { location: 'page-content' });
      if (control?.matches?.('.home-profile__print')) this.track('card_print_click', { location: 'page-content' });
      if (control?.matches?.('.refer')) this.track('referral_panel_open', { location: 'page-content' });
      const anchor = (event.target as Element | null)?.closest?.(
        'a[href]',
      ) as HTMLAnchorElement | null;
      if (!anchor) return;
      const target = new URL(anchor.href, this.document.location.href);
      const method: NavigationMethod = anchor.closest('header.site-header')
        ? 'header'
        : anchor.closest('app-carousel')
          ? 'carousel'
          : anchor.closest('app-rigby-guide')
            ? 'rigby'
            : anchor.closest('footer')
              ? 'footer'
              : anchor.closest('app-slide-hero')
                ? 'hero'
                : 'in-page';
      const location: Location =
        method === 'header' ? 'primary-navigation' : method === 'in-page' ? 'page-content' : method;
      const slide = anchor.closest('[data-slide-id]')?.getAttribute('data-slide-id');
      const slideId = PORTFOLIO_SLIDES.find((s) => s.id === slide)?.id;
      const destination =
        target.origin === this.document.location.origin && !anchor.hasAttribute('download')
          ? publicPath(target.pathname)
          : '/other';
      const context: LinkContext = {
        source_page: publicPath(this.document.location.pathname),
        navigation_method: method,
        location,
        ...(destination !== '/other' ? { destination_path: destination } : {}),
        ...(slideId ? { slide_id: slideId } : {}),
      };
      this.activeLink = context;
      queueMicrotask(() => {
        this.activeLink = null;
      });
      // A real outbound activation is distinct from loading the embedded exhibit
      // or navigating to its DJP case study. Never forward the external URL.
      if (
        target.origin === 'https://shadywhitevan.rocks' &&
        anchor.closest('header, main, footer')
      ) {
        this.track('external_project_click', { location, project: 'shady-white-van' });
        return;
      }
      if (
        destination === '/other' ||
        destination === context.source_page ||
        !anchor.closest('header, main, footer, app-rigby-guide')
      )
        return;
      if (
        !event.ctrlKey &&
        !event.metaKey &&
        !event.shiftKey &&
        event.button === 0 &&
        anchor.target !== '_blank'
      )
        this.pendingLink = context;
      if (method === 'carousel' && slideId)
        this.track('carousel_cta_click', { location, slide: slideId, destination });
      else this.track('navigation_click', { location, destination_path: destination });
    } catch {
      /* Optional telemetry must not affect native links. */
    }
  }
  private pageView(url: string): boolean {
    const path = publicPath(url),
      window = this.document.defaultView;
    if (!window) return false;
    if (path === '/other') {
      this.previousPage = '/other';
      this.previousView = '/other';
      return false;
    }
    const code = homepageCampaignId(url.split(/[?#]/, 1)[0]);
    const applicationCode = this.document.getElementById(applicationCardScriptId)?.getAttribute('data-code');
    const view = code && (routedHomepageCampaigns.includes(code) || applicationCode === code) ? '/' + code : path;
    const destination = new URL(url, SITE_ORIGIN);
    const identity = view + ':' + (destination.searchParams.get('campaign') ?? '');
    if (identity === this.previousView) return false;
    const source = this.previousPage;
    this.previousPage = path;
    this.previousView = identity;
    const title = publicPageForPath(path)?.title ?? this.document.title;
    const pageLocation = SITE_ORIGIN + path;
    // Angular owns page views. Keep the GA stream history option off; verify live collection.
    try {
      if (!this.enabled()) {
        ApplicationVisit.forget(window);
        return true;
      }
      const gtag = (window as Window & { gtag?: (...args: unknown[]) => void }).gtag;
      const referrer = source ? SITE_ORIGIN + source : this.safeReferrer();
      const campaign = source === null ? analyticsCampaign(destination) : '';
      const publicCode = new URLSearchParams(campaign).get('campaign');
      const key = code && code === applicationCode
        ? this.document.getElementById('application-attribution')?.getAttribute('content')
        : source === null ? this.landingKey : null;
      this.visit.navigate(window, destination, key);
      const reportingPage = this.visit.location(window, pageLocation);
      gtag?.('set', { page_location: reportingPage, page_title: title, page_referrer: referrer });
      gtag?.('event', 'page_view', {
        page_path: path,
        ...(path === '/' ? { home_view: code && roleDimensions[code] || (view !== path ? 'application' : 'default') } : {}),
        page_location: this.visit.location(window, pageLocation + campaign),
        ...(publicCode ? { campaign_content: publicCode, campaign_source: sourceLabel(publicCode)?.split(' · ')[0],
          campaign_medium: publicCode.startsWith('c-t') ? 'resume' : publicCode.startsWith('c-s') ? 'share' : 'portfolio' } : {}),
        page_title: title,
        page_referrer: referrer,
        source_page: source ?? '/entry',
        navigation_method: this.pageMethod,
      });
      window.dispatchEvent?.(new Event('portfolio-analytics-activity'));
    } catch {
      /* Best effort; never log page data or retry duplicate views. */
    }
    return true;
  }
  private safeReferrer(): string {
    try {
      const referrer = new URL(this.document.referrer);
      if (!['http:', 'https:'].includes(referrer.protocol)) return '';
      return referrer.origin === SITE_ORIGIN
        ? SITE_ORIGIN + publicPath(referrer.pathname)
        : referrer.origin + '/';
    } catch {
      return '';
    }
  }
  private internalBrowser(): boolean {
    try {
      return this.document.defaultView?.localStorage.getItem(INTERNAL_BROWSER_KEY) === '1';
    } catch {
      return false;
    }
  }
  private enabled(): boolean {
    const window = this.document.defaultView;
    return (
      !!window &&
      !(window as Window & { 'ga-disable-G-WQBYGF4Z8F'?: boolean })['ga-disable-G-WQBYGF4Z8F'] &&
      ['djamespoer.com', 'www.djamespoer.com'].includes(window.location.hostname) &&
      window.localStorage.getItem('portfolio.analytics.internal') !== '1' &&
      analyticsConsent(this.document)
    );
  }
  private readonly carouselExposures = new Set<string>();
  /** Root-service lifetime is the parent document, including SPA return visits. */
  carouselExposure(slide: 'shady-white-van'): void {
    if (this.carouselExposures.has(slide)) return;
    try {
      if (publicPath(this.document.location?.pathname ?? '') !== '/') return;
      if (this.track('carousel_exposure', { location: 'carousel', slide }))
        this.carouselExposures.add(slide);
    } catch {
      /* Optional telemetry; failed/suppressed attempts do not consume exposure. */
    }
  }
  // GA supplies the session identifier; never invent a visitor/session tracking identifier.
  // Persist only session-level denominator flags, not action history or personal data.
  private statePending = new Set<string>();
  rigbySessionState(
    action: 'shown' | 'saved_off',
    surface?: 'encounter' | 'companion' | 'greeting',
    visible: () => boolean = () => true,
  ): void {
    try {
      const view = this.document.defaultView as
        (Window & { gtag?: (...args: unknown[]) => void }) | null;
      if (!view?.gtag || !this.enabled() || !visible() || this.statePending.has(action)) return;
      this.statePending.add(action);
      view.gtag?.('get', 'G-WQBYGF4Z8F', 'session_id', (session: unknown) => {
        this.statePending.delete(action);
        try {
          if (!this.enabled() || !visible() || !/^[0-9]{1,20}$/.test(String(session))) return;
          const key = 'rigby.analytics-session.v1';
          let flags: { session: string; expires: number; shown?: boolean; saved_off?: boolean } = {
            session: String(session),
            expires: Date.now() + 86400000,
          };
          try {
            const saved = JSON.parse(view.localStorage.getItem(key) ?? 'null');
            if (saved?.session === flags.session && saved.expires > Date.now()) flags = saved;
          } catch {
            /* No reconstruction of a visitor identity. */
          }
          const memoryKey = String(session) + ':' + action;
          if (flags[action] || this.stateSent.has(memoryKey)) return;
          this.stateSent.add(memoryKey);
          flags.expires = Date.now() + 86400000;
          flags[action] = true;
          try {
            view.localStorage.setItem(key, JSON.stringify(flags));
          } catch {
            /* same-page dedup */
          }
          this.track('rigby_encounter', {
            location: 'rigby',
            action,
            ...(surface ? { surface } : {}),
          });
        } catch {
          /* Optional, no telemetry retries with private data. */
        }
      });
      // A blocked tag must not permanently prevent a later consented exposure check.
      view.setTimeout?.(() => this.statePending.delete(action), 5000);
    } catch {
      this.statePending.delete(action);
    }
  }
  private readonly stateSent = new Set<string>();
  private correlation: {
    session: string;
    attempt: string;
    method: 'text' | 'url' | 'file';
    expires: number;
  } | null = null;
  private currentCorrelation() {
    try {
      const stored = this.document.defaultView?.sessionStorage.getItem('thingamajob.funnel');
      if (stored) this.correlation = JSON.parse(stored);
    } catch {
      /* Session-only in-memory fallback; no fingerprinting. */
    }
    if (
      !this.correlation ||
      !Number.isFinite(this.correlation.expires) ||
      !/^[a-f0-9-]{36}$/i.test(this.correlation.session ?? '') ||
      !/^[a-f0-9-]{36}$/i.test(this.correlation.attempt ?? '') ||
      this.correlation.expires <= Date.now()
    ) {
      this.correlation = null;
      try {
        this.document.defaultView?.sessionStorage.removeItem('thingamajob.funnel');
      } catch {
        /* optional */
      }
    }
    return this.correlation;
  }
  beginEvaluation(method: 'text' | 'url' | 'file'): Record<string, string> {
    const previous = this.currentCorrelation();
    const current = (this.correlation = {
      session: previous?.session ?? crypto.randomUUID(),
      attempt: crypto.randomUUID(),
      method,
      expires: previous?.expires ?? Date.now() + 30 * 60 * 1000,
    });
    try {
      this.document.defaultView?.sessionStorage.setItem(
        'thingamajob.funnel',
        JSON.stringify(current),
      );
    } catch {
      /* optional */
    }
    this.track('evaluation_submitted', { location: 'page-content', input_method: method });
    return {
      'Idempotency-Key': current.attempt,
      'X-TAMJ-Session': current.session,
      'X-TAMJ-Method': method,
      // SCRUM-282: lets James's private review tag QA runs instead of counting them as visitors.
      ...(this.internalBrowser() ? { 'X-TAMJ-Internal': '1' } : {}),
    };
  }
  private conversion(
    event: keyof EventParameters,
    parameters: EventParameters[keyof EventParameters],
  ) {
    const current = this.currentCorrelation();
    const window = this.document.defaultView;
    if (!current || !window?.fetch) return;
    const p = parameters as unknown as Record<string, string | undefined>;
    const context = this.conversionContext(event, p);
    if (!context) return;
    // Only finite event/context enums go to the Worker, never the original link, JD or filename.
    void window
      .fetch('/test/thingamajob/events', {
        method: 'POST',
        credentials: 'omit',
        keepalive: true,
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': current.attempt,
          'X-TAMJ-Session': current.session,
        },
        body: JSON.stringify({ event, context }),
      })
      .catch(() => {});
  }
  /** The one finite value the Worker stores per event; null means the event isn't a conversion. */
  private conversionContext(
    event: keyof EventParameters,
    p: Record<string, string | undefined>,
  ): string | null {
    switch (event) {
      case 'evaluation_result_viewed':
        return p['input_method'] ?? null;
      case 'external_profile_click':
        return p['profile'] ?? null;
      case 'case_study_open':
      case 'case_study_view':
      case 'work_open':
        return p['employer'] ?? null;
      case 'resume_download':
        return p['surface'] ?? 'public-current';
      case 'contact_click':
        return 'email';
      case 'evidence_view':
        return p['evidence'] ?? null;
      case 'thingamajob_sample_open':
        return 'sample';
      case 'brief_share':
        return p['method'] ?? null;
      case 'brief_open':
        return p['state'] ?? null;
      case 'brief_contact':
        return p['surface'] ?? null;
      default:
        return null;
    }
  }
  track<E extends keyof EventParameters>(
    event: E,
    parameters: EventParameters[E],
    page?: string,
  ): boolean {
    // Optional telemetry never blocks a user action, even when browser storage/GA throws.
    try {
      const window = this.document.defaultView as
        (Window & { gtag?: (...args: unknown[]) => void }) | null;
      if (!window || !this.enabled()) return false;
      const filtered = publicEventParameters(event, parameters, publicPath);
      if (!filtered) return false;
      // Server records submit/complete/fail authoritatively. Browser records result visibility
      // and later intent; do not race the first submit before its D1 attempt exists.
      if (!['evaluation_submitted', 'evaluation_completed', 'evaluation_failed'].includes(event))
        this.conversion(event, filtered as unknown as EventParameters[E]);
      const { source, ...safe } = filtered;
      const context = this.activeLink;
      const pageLocation = SITE_ORIGIN + publicPath(page ?? window.location.pathname);
      const reportingPage = this.visit.location(window, pageLocation, location =>
        window.gtag?.('set', { page_location: location }),
      );
      window.gtag?.('event', event, {
        ...(reportingPage !== pageLocation ? { page_location: reportingPage } : {}),
        ...safe,
        source_page: publicPath(page ?? window.location.pathname),
        ...(source ? { interaction_source: source } : {}),
        ...(context
          ? {
              source_page: context.source_page,
              destination_path: context.destination_path,
              navigation_method: context.navigation_method,
              slide_id: context.slide_id,
            }
          : {}),
        page_path: publicPath(page ?? window.location.pathname),
        cta_location: filtered['location'],
      });
      if (
        event !== 'carousel_exposure' &&
        event !== 'evaluation_job_details' &&
        event !== 'evaluation_job_text' &&
        (event !== 'rigby_encounter' ||
          !['shown', 'saved_off'].includes(String(filtered['action'])))
      )
        window.dispatchEvent?.(new Event('portfolio-analytics-activity'));
      return typeof window.gtag === 'function';
    } catch {
      /* Non-critical; do not log URLs, values or provider errors. */
      return false;
    }
  }
}
