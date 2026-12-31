import { Subject } from 'rxjs';
import { NavigationStart, NavigationEnd, Router } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { DOCUMENT } from '@angular/common';
import { ElementRef } from '@angular/core';
import { PublicAnalytics, publicPath } from './public-analytics';
import { PublicTrack } from './public-track';
describe('Public analytics transport', () => {
  const gtag = vi.fn();
  const storage = vi.fn(() => null as string | null);
  const window = {
    location: new URL('https://djamespoer.com/'),
    localStorage: { getItem: storage },
    gtag,
  };
  beforeEach(() => {
    gtag.mockReset();
    storage.mockReset().mockReturnValue(null);
    window.location = new URL('https://djamespoer.com/');
    TestBed.configureTestingModule({
      providers: [
        {
          provide: DOCUMENT,
          useValue: { cookie: 'portfolio_analytics_consent=granted', defaultView: window },
        },
      ],
    });
  });
  it('keeps a shared brief token out of analytics paths and payloads', () => {
    const token = 'test-token-that-must-not-leak';
    window.location = new URL('https://djamespoer.com/thingamajob/brief/' + token);
    expect(publicPath(window.location.pathname)).toBe('/thingamajob');
    expect(TestBed.inject(PublicAnalytics).track('brief_open', {
      location: 'page-content',
      state: 'active',
    })).toBe(true);
    expect(gtag).toHaveBeenCalledWith('event', 'brief_open', expect.objectContaining({
      state: 'active',
      page_path: '/thingamajob',
    }));
    expect(JSON.stringify(gtag.mock.calls)).not.toContain(token);
  });
  it('preserves homepage attribution and legacy fields with normalized typed context', () => {
    TestBed.inject(PublicAnalytics).track('thingamajob_open', {
      location: 'home-thingamajob',
      source: 'homepage',
      destination_path: '/thingamajob',
    });
    expect(gtag).toHaveBeenCalledExactlyOnceWith('event', 'thingamajob_open', {
      location: 'home-thingamajob',
      interaction_source: 'homepage',
      destination_path: '/thingamajob',
      source_page: '/',
      page_path: '/',
      cta_location: 'home-thingamajob',
    });
  });
  it('identifies the dedicated article slide without collapsing its destination to other', () => {
    TestBed.inject(PublicAnalytics).track('carousel_cta_click', {
      location: 'carousel',
      slide: 'big-dumb-bass',
      destination: '/blognostisphere/like-a-big-dumb-bass',
    });
    expect(gtag).toHaveBeenCalledExactlyOnceWith('event', 'carousel_cta_click', {
      location: 'carousel',
      slide: 'big-dumb-bass',
      destination: '/blognostisphere/like-a-big-dumb-bass',
      source_page: '/',
      page_path: '/',
      cta_location: 'carousel',
    });
    expect(publicPath('/blognostisphere/like-a-big-dumb-bass')).toBe(
      '/blognostisphere/like-a-big-dumb-bass',
    );
  });
  it('drops arbitrary route data and strips queries/hashes from the browser path', () => {
    expect(publicPath('/private/client-record')).toBe('/other');
    window.location = new URL('https://djamespoer.com/about?email=private@example.invalid#private');
    TestBed.inject(PublicAnalytics).track('contact_click', {
      location: 'primary-navigation',
      contact_method: 'email',
    });
    expect(JSON.stringify(gtag.mock.calls)).not.toMatch(/private|@|\?|#/);
  });
  it('does not send on dev/protected/other-client hosts or internal traffic', () => {
    const service = TestBed.inject(PublicAnalytics);
    for (const host of [
      'localhost',
      'api-test.djamespoer.com',
      'api.djamespoer.com',
      'nurseericakortz.com',
    ]) {
      window.location = new URL('https://' + host);
      service.track('cookie_settings_open', { location: 'footer' });
    }
    window.location = new URL('https://djamespoer.com');
    storage.mockReturnValue('1');
    service.track('cookie_settings_open', { location: 'footer' });
    expect(gtag).not.toHaveBeenCalled();
  });
  it('swallows GA and storage failures without logging', () => {
    const service = TestBed.inject(PublicAnalytics);
    gtag.mockImplementation(() => {
      throw Error('blocked');
    });
    expect(() => service.track('cookie_settings_open', { location: 'footer' })).not.toThrow();
    storage.mockImplementation(() => {
      throw Error('storage denied');
    });
    expect(() => service.track('cookie_settings_open', { location: 'footer' })).not.toThrow();
  });
  it('joins private follow-up intent without sending correlation IDs or submitted content to GA', async () => {
    const fetch = vi.fn().mockResolvedValue({});
    const data = new Map<string, string>();
    const testWindow = {
      ...window,
      fetch,
      sessionStorage: {
        getItem: (key: string) => data.get(key) ?? null,
        setItem: (key: string, value: string) => data.set(key, value),
        removeItem: (key: string) => data.delete(key),
      },
    };
    TestBed.overrideProvider(DOCUMENT, {
      useValue: { cookie: 'portfolio_analytics_consent=granted', defaultView: testWindow },
    });
    const service = TestBed.inject(PublicAnalytics);
    const first = service.beginEvaluation('file');
    service.track('evaluation_result_viewed', { location: 'page-content', input_method: 'file' });
    service.track('external_profile_click', { location: 'footer', profile: 'linkedin' });
    expect(fetch).toHaveBeenCalledTimes(2);
    const [, options] = fetch.mock.calls[1];
    expect(options.headers['Idempotency-Key']).toBe(first['Idempotency-Key']);
    expect(options.headers['X-TAMJ-Session']).toBe(first['X-TAMJ-Session']);
    expect(JSON.parse(options.body)).toEqual({
      event: 'external_profile_click',
      context: 'linkedin',
    });
    const next = service.beginEvaluation('text');
    expect(next['Idempotency-Key']).not.toBe(first['Idempotency-Key']);
    expect(next['X-TAMJ-Session']).toBe(first['X-TAMJ-Session']);
    expect(JSON.stringify(gtag.mock.calls)).not.toContain(first['X-TAMJ-Session']);
    expect(JSON.stringify(gtag.mock.calls)).not.toContain(first['Idempotency-Key']);
    const saved = JSON.parse(data.get('thingamajob.funnel')!);
    data.set('thingamajob.funnel', JSON.stringify({ ...saved, expires: Date.now() - 1 }));
    expect(service.beginEvaluation('url')['X-TAMJ-Session']).not.toBe(first['X-TAMJ-Session']);
  });
});
describe('Explicit public link hooks', () => {
  const track = vi.fn();
  let anchor: HTMLAnchorElement;
  let hook: PublicTrack;
  beforeEach(() => {
    track.mockReset();
    anchor = document.createElement('a');
    TestBed.configureTestingModule({
      providers: [
        { provide: ElementRef, useValue: new ElementRef(anchor) },
        { provide: DOCUMENT, useValue: { location: new URL('https://djamespoer.com/') } },
        { provide: PublicAnalytics, useValue: { track } },
      ],
    });
    hook = TestBed.runInInjectionContext(() => new PublicTrack());
  });
  const activate = () => hook.activate({ isTrusted: true, type: 'click', button: 0 } as MouseEvent);
  it.each([
    ['https://x.com/djamespoer?private=hidden', 'x'],
    ['https://www.facebook.com/djamespoer', 'facebook'],
    ['https://bsky.app/profile/djamespoer.com', 'bluesky'],
  ])('records only the profile type for %s', (href, profile) => {
    anchor.href = href;
    activate();
    expect(track).toHaveBeenCalledExactlyOnceWith(
      'external_profile_click',
      { location: 'page-content', profile },
      '/',
    );
  });
  it.each([
    'https://x.com/djamespoer/status/123',
    'https://www.facebook.com/djamespoer/posts/123',
    'https://bsky.app/profile/djamespoer.com/post/private',
    'https://bsky.app/',
    'https://x.com.evil.invalid/djamespoer',
  ])('excludes non-profile paths and lookalike hosts: %s', (href) => {
    anchor.href = href;
    activate();
    expect(track).not.toHaveBeenCalled();
  });
  it.each([
    ['https://djamespoer.com/assets/resume/d-james-poer-resume.pdf', 'resume_download'],
    ['mailto:private@example.invalid?body=private', 'contact_click'],
    ['https://djamespoer.com/thingamajob?private=hidden', 'thingamajob_open'],
    ['https://djamespoer.com/work/ips', 'case_study_open'],
    ['https://www.linkedin.com/in/djamespoer', 'external_profile_click'],
  ])('counts %s with safe parameters only', (href, event) => {
    anchor.href = href;
    anchor.download = '';
    activate();
    expect(track).toHaveBeenCalledTimes(1);
    expect(track.mock.calls[0][0]).toBe(event);
    expect(JSON.stringify(track.mock.calls[0][1])).not.toMatch(/private|@|https?:|mailto:|\?/);
  });
  it.each([
    ['d-james-poer-resume.pdf', 'public-current'],
    ['D-James-Poer-Full-Career-Spectrum-Resume-v4.pdf', 'full-career-spectrum-v4'],
    ['roles/D-James-Poer-Design-Engineer-Resume-v4.pdf', 'design-engineer-v4'],
  ])('identifies the approved static download %s without exposing its URL', (filename, id) => {
    anchor.href = 'https://djamespoer.com/assets/resume/' + filename;
    anchor.download = '';
    activate();
    expect(track).toHaveBeenCalledExactlyOnceWith(
      'resume_download',
      { location: 'page-content', asset_name: id, resume_id: id },
      '/',
    );
  });
  it('does not treat repositories, unrelated downloads or protected destinations as profile/product entries', () => {
    for (const href of [
      'https://github.com/mentalnote74/djamespoer.com',
      'https://djamespoer.com/other.pdf',
      'https://api-test.djamespoer.com/thingamajob',
    ]) {
      anchor.href = href;
      anchor.download = '';
      activate();
    }
    expect(track).not.toHaveBeenCalled();
  });
  it('ignores synthetic/right-click input and counts middle-click once', () => {
    anchor.href = 'https://djamespoer.com/thingamajob';
    hook.activate({ isTrusted: false, type: 'click', button: 0 } as MouseEvent);
    hook.activate({ isTrusted: true, type: 'click', button: 2 } as MouseEvent);
    expect(track).not.toHaveBeenCalled();
    hook.activate({ isTrusted: true, type: 'auxclick', button: 1 } as MouseEvent);
    expect(track).toHaveBeenCalledTimes(1);
  });
});

// A router-shaped subject isolates completed routes without bootstrapping unrelated features.
describe('public route journeys', () => {
  const gtag = vi.fn();
  let events: Subject<NavigationStart | NavigationEnd>;
  let handlers: Map<string, (event: MouseEvent) => void>;
  let location: URL;
  let applicationCode: string | null;
  let reportingKey: string | null;
  const route = (id: number, path: string, trigger: 'imperative' | 'popstate' = 'imperative') => {
    events.next(new NavigationStart(id, path, trigger));
    events.next(new NavigationEnd(id, path, path));
  };
  beforeEach(() => {
    gtag.mockReset();
    applicationCode = null;
    reportingKey = null;
    events = new Subject();
    handlers = new Map();
    location = new URL(
      'https://djamespoer.com/blognostisphere?utm_source=linkedin&utm_medium=social&secret=hidden#private',
    );
    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: { events } },
        {
          provide: DOCUMENT,
          useValue: {
            getElementById: (id: string) => applicationCode
              ? { getAttribute: () => id === 'application-attribution' ? reportingKey : applicationCode }
              : null,
            cookie: 'portfolio_analytics_consent=granted',
            location,
            referrer: 'https://www.linkedin.com/feed/?private=hidden',
            addEventListener: (name: string, fn: (event: MouseEvent) => void) =>
              handlers.set(name, fn),
            removeEventListener: vi.fn(),
            defaultView: { location, localStorage: { getItem: () => null }, gtag },
          },
        },
      ],
    });
    TestBed.inject(PublicAnalytics);
  });
  it('groups an application landing, actions and subsequent pages without exposing the card', () => {
    applicationCode = 'c-1a2b3c4d';
    reportingKey = '0123456789abcdef01234567';
    location.href = 'https://djamespoer.com/' + applicationCode + '?utm_content=private&email=hidden';
    route(1, location.pathname + location.search);
    TestBed.inject(PublicAnalytics).track('fit_open', { location: 'page-content' });
    location.href = 'https://djamespoer.com/engineering?campaign=' + applicationCode;
    route(2, location.pathname + location.search);
    const events = gtag.mock.calls.filter(([command]) => command === 'event');
    expect(events.map(([, name]) => name)).toEqual(['page_view', 'fit_open', 'page_view', 'evidence_view']);
    const pages = events.map(([, , data]) => new URL(data.page_location));
    expect(pages[0].searchParams.get('utm_content')).toBe(reportingKey);
    expect(pages[2].searchParams.has('utm_content')).toBe(false);
    const visit = pages[0].searchParams.get('app_visit');
    expect(visit).toMatch(/^[a-f0-9]{24}$/);
    for (const page of pages) {
      expect(page.searchParams.get('app_ref')).toBe(reportingKey);
      expect(page.searchParams.get('app_visit')).toBe(visit);
    }
    expect(JSON.stringify(gtag.mock.calls)).not.toMatch(/1a2b3c4d|private|hidden/);
    route(3, '/c-unknown');
    expect(gtag.mock.calls.at(-1)?.[2].page_location).toBe('https://djamespoer.com/');
  });
  it('credits a direct landing on a tagged inner page, in order and without its code', async () => {
    reportingKey = '0123456789abcdef01234567';
    const lookup = vi.fn().mockResolvedValue(Response.json({ key: reportingKey }));
    vi.stubGlobal('fetch', lookup);
    location.href = 'https://djamespoer.com/engineering?campaign=c-1a2b3c4d';
    route(1, location.pathname + location.search);
    route(2, '/about?campaign=c-1a2b3c4d');
    await vi.waitFor(() => expect(gtag.mock.calls.filter(([, name]) => name === 'page_view')).toHaveLength(2));
    vi.unstubAllGlobals();
    expect(lookup).toHaveBeenCalledTimes(1);
    const events = gtag.mock.calls.filter(([command]) => command === 'event');
    expect(events.map(([, name, data]) => name + ' ' + data.page_path)).toEqual([
      'page_view /engineering', 'evidence_view /engineering', 'page_view /about',
    ]);
    for (const [, , data] of events) expect(data.page_location).toContain('app_ref=' + reportingKey);
    expect(JSON.stringify(gtag.mock.calls)).not.toContain('1a2b3c4d');
  });
  it('counts a tagged inner page when its application cannot be verified', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    location.href = 'https://djamespoer.com/engineering?campaign=c-1a2b3c4d';
    route(1, location.pathname + location.search);
    await vi.waitFor(() => expect(gtag.mock.calls.some(([, name]) => name === 'page_view')).toBe(true));
    vi.unstubAllGlobals();
    expect(JSON.stringify(gtag.mock.calls)).not.toMatch(/app_ref|1a2b3c4d/);
  });
  it('credits public r\u00e9sum\u00e9 and role codes on inner pages', () => {
    location.href = 'https://djamespoer.com/a-z?campaign=c-r2eabd579458f0b8';
    route(1, location.pathname + location.search);
    expect(gtag.mock.calls.find(([, name]) => name === 'page_view')?.[2].page_location)
      .toBe('https://djamespoer.com/a-z?utm_content=c-r2eabd579458f0b8');
  });
  it('counts a reserved application landing without exposing the reserved path', () => {
    location.search = '?utm_source=resume-direct&utm_medium=resume&utm_campaign=job-search&utm_content=header-site';
    route(1, '/c-35inyt8iiu2f' + location.search);
    const views = gtag.mock.calls.filter(([command, name]) => command === 'event' && name === 'page_view');
    expect(views).toHaveLength(1);
    expect(views[0][2]).toMatchObject({
      page_path: '/',
      home_view: 'application',
      page_location: 'https://djamespoer.com/?utm_source=resume-direct&utm_medium=resume&utm_campaign=job-search',
    });
  });

  it('counts a runtime application landing and retains permitted UTMs', () => {
    applicationCode = 'c-1a2b3c4d';
    location.search = '?utm_source=resume-direct&utm_medium=resume&utm_campaign=job-search&utm_content=header-site.private-id&utm_term=private-id&secret=omit';
    route(1, '/' + applicationCode + location.search);
    const views = gtag.mock.calls.filter(([command, name]) => command === 'event' && name === 'page_view');
    expect(views).toHaveLength(1);
    expect(views[0][2]).toMatchObject({
      page_path: '/',
      home_view: 'application',
      page_location: 'https://djamespoer.com/?utm_source=resume-direct&utm_medium=resume&utm_campaign=job-search',
    });
  });

  it('counts a published homepage campaign, preserves permitted UTMs and drops unknown codes', () => {
    location.search = '?utm_source=qa&utm_campaign=job-search&secret=hidden';
    route(1, '/c-k7m2?utm_source=qa&utm_campaign=job-search&secret=hidden');
    route(2, '/c-private');
    const views = gtag.mock.calls.filter(([command, name]) => command === 'event' && name === 'page_view');
    expect(views.map(([, , data]) => data.page_location)).toEqual([
      'https://djamespoer.com/?utm_campaign=job-search',
      'https://djamespoer.com/',
    ]);
    expect(views[0][2].home_view).toBe('front-end-engineer');
  });
  it('covers public articles/journal, counts initial/completed/history once, and excludes query-only or unknown routes', () => {
    route(1, '/blognostisphere');
    route(2, '/about');
    route(3, '/about?email=hidden#private');
    route(4, '/blognostisphere', 'popstate');
    route(5, '/private/person');
    route(6, '/about', 'popstate');
    const views = gtag.mock.calls.filter((c) => c[0] === 'event' && c[1] === 'page_view');
    expect(views).toHaveLength(4);
    expect(views[0][2].page_title).toBe('Blognostisphere | D. James Poer');
    expect(views[0][2].page_location).toBe(
      'https://djamespoer.com/blognostisphere?utm_source=linkedin&utm_medium=social',
    );
    expect(views[0][2].page_referrer).toBe('https://www.linkedin.com/');
    expect(views[2][2].navigation_method).toBe('history');
    expect(JSON.stringify(gtag.mock.calls)).not.toMatch(/hidden|secret|person|#private/);
    expect(publicPath('/blognostisphere/the-difference-between-good-and-good-enough')).not.toBe(
      '/other',
    );
    expect(publicPath('/product-journal/2026-10-22')).not.toBe('/other');
    expect(publicPath('/product-journal/2099-01-01')).toBe('/other');
  });
  it('adds decoded attribution to the initial article page view only', () => {
    location.href = 'https://djamespoer.com/blognostisphere/flex?r=9v&private=hidden';
    const view = TestBed.inject(DOCUMENT).defaultView as Window & {
      portfolioEntryCampaignQuery?: string;
    };
    view.portfolioEntryCampaignQuery =
      '?utm_source=twitter&utm_medium=social&utm_campaign=flex&utm_content=share_button';
    route(1, '/blognostisphere/flex?r=9v&private=hidden');
    route(2, '/about');
    const views = gtag.mock.calls.filter(([command, name]) => command === 'event' && name === 'page_view');
    expect(views.map((call) => call[2].page_location)).toEqual([
      'https://djamespoer.com/blognostisphere/flex' + view.portfolioEntryCampaignQuery,
      'https://djamespoer.com/about',
    ]);
  });

  it('records genuine outbound SWV actions separately and rejects synthetic/spoofed destinations', () => {
    const main = document.createElement('main');
    main.innerHTML = '<a href="https://shadywhitevan.rocks/?private=hidden#secret">Live SWV</a>';
    const anchor = main.querySelector('a')!;
    const dispatch = (type: string, button: number, trusted = true) =>
      handlers.get(type)!({
        isTrusted: trusted,
        type,
        button,
        target: anchor,
      } as unknown as MouseEvent);
    dispatch('click', 0, false);
    dispatch('auxclick', 0);
    expect(gtag).not.toHaveBeenCalled();
    dispatch('click', 0);
    dispatch('auxclick', 1);
    expect(gtag.mock.calls.filter((c) => c[1] === 'external_project_click')).toHaveLength(2);
    expect(gtag.mock.calls[0]).toEqual([
      'event',
      'external_project_click',
      expect.objectContaining({
        project: 'shady-white-van',
        cta_location: 'page-content',
        navigation_method: 'in-page',
      }),
    ]);
    expect(JSON.stringify(gtag.mock.calls)).not.toMatch(/private|secret|https:\/\/shady/);
    gtag.mockClear();
    anchor.href = 'https://shadywhitevan.rocks.evil.invalid/';
    dispatch('click', 0);
    expect(gtag).not.toHaveBeenCalled();
  });
  it('distinguishes a header link from a carousel CTA and bounds its slide/context', () => {
    route(1, '/blognostisphere');
    const header = document.createElement('header');
    header.className = 'site-header';
    header.innerHTML = '<a href="https://djamespoer.com/about?private=hidden">About</a>';
    const click = (anchor: HTMLAnchorElement) =>
      handlers.get('click')!({
        isTrusted: true,
        type: 'click',
        button: 0,
        target: anchor,
      } as unknown as MouseEvent);
    click(header.querySelector('a')!);
    route(2, '/about');
    const carousel = document.createElement('main');
    carousel.innerHTML =
      '<app-carousel><section data-slide-id="djp-conservatory"><a href="https://djamespoer.com/work/djamespoer">Explore</a></section></app-carousel>';
    click(carousel.querySelector('a')!);
    route(3, '/work/djamespoer');
    const clicks = gtag.mock.calls.filter((c) =>
      ['navigation_click', 'carousel_cta_click'].includes(c[1]),
    );
    expect(clicks).toHaveLength(2);
    expect(clicks[0][2]).toMatchObject({
      navigation_method: 'header',
      destination_path: '/about',
      cta_location: 'primary-navigation',
    });
    expect(clicks[1][2]).toMatchObject({
      navigation_method: 'carousel',
      destination_path: '/work/djamespoer',
      slide_id: 'djp-conservatory',
    });
    expect(JSON.stringify(clicks)).not.toContain('private');
  });
});
