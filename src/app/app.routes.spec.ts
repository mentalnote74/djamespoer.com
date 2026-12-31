import { TestBed } from '@angular/core/testing';
import { NavigationEnd, provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { DOCUMENT, Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { firstValueFrom, filter } from 'rxjs';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';
import { interiorRoutes } from './app.routes.interior';
import { EXL_WORK_HISTORY } from './components/case-study/exl-work.content';
import { IPS_WORK_HISTORY } from './components/case-study/ips-work.content';
import { TCC_WORK_HISTORY } from './components/case-study/tcc-work.content';
import { DR_WORK_HISTORY } from './components/case-study/dr-work.content';
import { DJAMESPOER_CASE_STUDY } from './components/case-study/djamespoer.content';
import { Title } from '@angular/platform-browser';

import { applicationCardScriptId } from './content/application-intro';
import { defaultHomeContent } from './content/home-content';

const workPages = [
  ['exl', EXL_WORK_HISTORY],
  ['ips', IPS_WORK_HISTORY],
  ['tcc', TCC_WORK_HISTORY],
  ['dr', DR_WORK_HISTORY],
  ['djamespoer', DJAMESPOER_CASE_STUDY],
] as const;

const normalizedText = (text: string) => text.replace(/\s+/g, ' ').trim();

describe('Work routes', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }));
    vi.stubGlobal('IntersectionObserver', class {
      observe() {}
      unobserve() {}
      disconnect() {}
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [provideRouter(routes, withComponentInputBinding()), provideLocationMocks()],
    }),
  );
  it('restores legitimate routes through back and forward history navigation', async () => {
    const harness = await RouterTestingHarness.create('/about');
    await harness.navigateByUrl('/work/tcc');
    const router = TestBed.inject(Router);
    router.setUpLocationChangeListener();
    const location = TestBed.inject(Location);
    const back = firstValueFrom(
      router.events.pipe(filter((event) => event instanceof NavigationEnd)),
    );
    location.back();
    await back;
    expect(router.url).toBe('/about');
    const forward = firstValueFrom(
      router.events.pipe(filter((event) => event instanceof NavigationEnd)),
    );
    location.forward();
    await forward;
    expect(router.url).toBe('/work/tcc');
  });
  it('keeps route boundaries lazy, the Work alias, and a non-redirecting not-found fallback', async () => {
    const home = routes.find((route) => route.path === '' && route.loadComponent)!;
    const interior = routes.find((route) => route.loadChildren)!;
    expect(home.loadComponent).toBeTypeOf('function');
    expect(home.component).toBeUndefined();
    expect(await interior.loadChildren!()).toBe(interiorRoutes);
    expect(interiorRoutes.find((route) => route.path === 'work')).toEqual({
      path: 'work',
      pathMatch: 'full',
      redirectTo: '',
    });
    expect(interiorRoutes.at(-1)).toMatchObject({
      path: '**',
      title: 'Page not found | D. James Poer',
      data: { robots: 'noindex, nofollow' },
    });
    expect(interiorRoutes.at(-1)?.redirectTo).toBeUndefined();
    expect(interiorRoutes.filter((route) => route.path?.startsWith('work'))).toHaveLength(6);
    for (const route of interiorRoutes.filter((route) => route.redirectTo === undefined)) {
      expect(route.loadComponent).toBeTypeOf('function');
      expect(route.component).toBeUndefined();
    }
    expect(interiorRoutes.map((route) => route.path)).toEqual(
      expect.arrayContaining([
        'engineering',
        'ux-product',
        'accessibility',
        'ai',
        'creative',
        'impact',
      ]),
    );
  });
  it.each([
    ['c-35inyt8iiu2f', 'I like the part where it actually has to work.'],
    ['c-k7m2', 'I like the part where it actually has to work.'],
    ['c-r4v8', 'Build for the next change.'],
    ['c-t6q3', "Design doesn't stop at the handoff."],
    ['c-m9x2', 'Consistency without conformity.'],
    ['c-p3h7', 'Design for the outcome.'],
    ['c-w8n4', "A feature isn't finished until people can use it."],
  ])('resolves %s to its approved homepage assembly', async (id, headline) => {
    const harness = await RouterTestingHarness.create('/' + id + '?utm_source=qa');
    const root = harness.routeNativeElement!;
    const profile = root.querySelector('.home-profile')!;
    expect(profile.firstElementChild?.tagName).toBe('H1');
    expect(normalizedText(profile.querySelector('h1')!.textContent))
      .toBe('James Poer Senior UX Engineer · Front-End Architect');
    expect(profile.querySelector('h2')?.textContent?.trim())
      .toBe('Design, engineering, and accessibility');
    expect(root.querySelector('.home-opening__title')?.textContent?.trim()).toBe(headline);
    const disclosure = profile.querySelector<HTMLDetailsElement>('details')!;
    expect(disclosure.open).toBe(false);
    expect(disclosure.querySelector('summary')?.textContent?.trim())
      .toBe('Paste a job posting. See where James fits.');
    expect(disclosure.querySelectorAll('li')).toHaveLength(0);
    expect(profile.querySelector('.profile-actions a')?.getAttribute('href'))
      .toBe('/' + id + '#current-work');
    expect(root.querySelector('#current-work.home-editorial')?.getAttribute('tabindex')).toBe('-1');
    expect(root.querySelector('.home-carousel + #current-work')).not.toBeNull();
    expect(root.querySelector('.carousel-visibility')).not.toBeNull();
    await harness.navigateByUrl('/');
    expect(harness.routeNativeElement?.querySelector('.home-opening__title')?.textContent?.trim())
      .toBe('Curiosity. Creativity. A dangerous amount of competence.');
  });

  it('places approved application sections only on the matching reserved route', async () => {
    const document = TestBed.inject(DOCUMENT);
    const payload = document.createElement('script');
    payload.id = applicationCardScriptId;
    payload.type = 'application/json';
    payload.textContent = JSON.stringify({
      code: 'c-slotqa01',
      fallback: 'c-r4v8',
      intro: null,
      sections: {
        'after-me': { links: [{ label: 'See this work sample', href: '/work/djamespoer' }] },
        'featured-evidence': { heading: 'Employer proof', paragraphs: ['A focused example.'] },
        'before-contact': { heading: 'One last detail', bullets: ['A public detail.'] },
      },
    });
    document.head.append(payload);
    try {
      const harness = await RouterTestingHarness.create('/c-slotqa01?utm_source=qa');
      const root = harness.routeNativeElement!;
      expect(root.querySelector('.home-profile + .editorial-content a')?.textContent)
        .toContain('See this work sample');
      const headings = [...root.querySelectorAll('.home-opening__title, .home-view > section > h2')]
        .map(heading => heading.textContent?.trim());
      expect(headings[0]).toBe('Build for the next change.');
      expect(headings.indexOf('Employer proof')).toBe(headings.indexOf('An architecture you can actually explore.') + 1);
      expect(headings.at(-2)).toBe('One last detail');
      await harness.navigateByUrl('/c-r4v8');
      expect(harness.routeNativeElement?.textContent).not.toContain('Employer proof');
      expect(harness.routeNativeElement?.textContent).not.toContain('See this work sample');
    } finally {
      payload.remove();
    }
  });

  it.each([false, true])('shows only proof and contact on an employer card with legacy résumé action = %s', async (legacy) => {
    const document = TestBed.inject(DOCUMENT);
    const payload = document.createElement('script');
    payload.id = applicationCardScriptId;
    payload.type = 'application/json';
    const actions = [
      { label: 'Explore the proof', href: '/work/djamespoer', icon: 'arrow' },
      { label: 'Email me', href: 'mailto:djamespoer@djamespoer.com', icon: 'mail' },
    ];
    if (legacy) actions.splice(1, 0, { label: 'Résumé', href: '/resume', icon: 'file' });
    payload.textContent = JSON.stringify({
      code: 'c-resumeqa',
      fallback: 'c-r4v8',
      intro: {
        title: 'A tailored introduction',
        subtitle: 'Front-End Architect',
        children: ['Here is the work that matches your role.'],
        actions,
      },
    });
    document.head.append(payload);
    try {
      const harness = await RouterTestingHarness.create('/c-resumeqa');
      const root = harness.routeNativeElement!;
      expect(root.querySelector('.home-profile h2')?.textContent?.trim()).toBe('A tailored introduction');
      expect([...root.querySelectorAll('.profile-actions a')].map(link => link.getAttribute('href')))
        .toEqual(['/work/djamespoer?campaign=c-resumeqa', 'mailto:djamespoer@djamespoer.com']);
      await harness.navigateByUrl('/c-r4v8');
      expect(harness.routeNativeElement?.querySelector('.profile-actions a[href="/resume?campaign=c-r4v8"]')).not.toBeNull();
    } finally {
      payload.remove();
    }
  });

  it('omits the Me card work jump on a copy-only homepage', async () => {
    const router = TestBed.inject(Router);
    router.resetConfig([{
      path: 'copy-only',
      loadComponent: () => import('./components/home/home').then(({ Home }) => Home),
      data: { homeCampaign: { ...defaultHomeContent, projectCards: [] } },
    }, ...router.config]);
    const harness = await RouterTestingHarness.create('/copy-only');
    const root = harness.routeNativeElement!;
    expect(root.querySelector('.home-carousel + #current-work')).not.toBeNull();
    const links = [...root.querySelectorAll('.profile-actions a')];
    expect(links.map(link => link.getAttribute('href'))).toEqual([
      '/resume',
      'mailto:djamespoer@djamespoer.com',
    ]);
  });

  it('uses homepage content for an unknown campaign code and strips legacy tracking on navigation', async () => {
    const url = '/c-z9z9?utm_source=qa';
    const harness = await RouterTestingHarness.create(url);
    const root = harness.routeNativeElement!;
    expect(TestBed.inject(Router).url).toBe('/c-z9z9');
    expect(normalizedText(root.querySelector('h1')!.textContent))
      .toBe('James Poer Senior UX Engineer · Front-End Architect');
    const toggle = root.querySelector<HTMLButtonElement>('.carousel-visibility')!;
    toggle.click();
    harness.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(root.querySelector('app-carousel')).toBeNull();
    toggle.click();
    harness.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(root.querySelector('app-carousel')).not.toBeNull();
  });
  it.each(['/missing-page', '/work/missing/nested?source=test#details'])(
    'retains %s and offers real recovery links instead of redirecting Home',
    async (url) => {
      const harness = await RouterTestingHarness.create(url);
      const root = harness.routeNativeElement!;
      expect(TestBed.inject(Router).url).toBe(url);
      expect(root.querySelectorAll('h1')).toHaveLength(1);
      expect(root.querySelector('h1')?.textContent).toBe('Page not found');
      expect(root.querySelector('h1')?.getAttribute('tabindex')).toBe('-1');
      expect(root.querySelectorAll('main')).toHaveLength(0);
      expect(TestBed.inject(Title).getTitle()).toBe('Page not found | D. James Poer');
      expect(root.querySelector('a[href="/"]')?.textContent).toContain('Return to Home');
      expect(root.querySelector('a[href="/engineering"]')).not.toBeNull();
      await harness.navigateByUrl('/about');
      expect(TestBed.inject(Router).url).toBe('/about');
      expect(harness.routeNativeElement?.textContent).not.toContain('Page not found');
    },
  );
  it.each(workPages)('renders approved /work/%s context after its heading', async (path, study) => {
    const harness = await RouterTestingHarness.create(`/work/${path}`);
    const heading = harness.routeNativeElement!.querySelector('h1')!;
    const article = harness.routeNativeElement!.querySelector('article.case-study')!;
    const context = Array.from(article.children).filter((element) => element.tagName === 'P');
    const introduction =
      typeof study.introduction === 'string' ? [study.introduction] : (study.introduction ?? []);
    const text = normalizedText(context.map((paragraph) => paragraph.textContent).join(' '));
    for (const paragraph of introduction) {
      expect(text).toContain(normalizedText(paragraph));
    }
    expect(context.length).toBeGreaterThan(0);
    expect(
      heading.compareDocumentPosition(context[0]) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(text).not.toMatch(/[\uFFFD\u00C2\u00C3]/);
  });
  it.each(workPages)(
    'renders the current authored /work/%s document with one heading and its sections in order',
    async (path, study) => {
      const harness = await RouterTestingHarness.create(`/work/${path}`);
      const root = harness.routeNativeElement!;
      expect(root.querySelectorAll('h1')).toHaveLength(1);
      expect(root.querySelector('h1')?.textContent).toBe(study.title);
      expect(root.querySelector('article')).not.toBeNull();
      expect(
        Array.from(
          root.querySelectorAll('article.case-study > section:not(#comments) > h2'),
          (h) => h.textContent,
        ),
      ).toEqual(study.sections.map((section) => section.heading));
      expect(root.querySelectorAll('#comments')).toHaveLength(path === 'djamespoer' ? 1 : 0);
      expect(root.textContent).not.toContain('Content pending.');
    },
  );
});
