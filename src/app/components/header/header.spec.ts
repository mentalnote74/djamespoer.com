import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { routes } from '../../app.routes';
import { Header } from './header';

describe('Header', () => {
  it('renders only confirmed profiles with accessible names and safe relationships', () => {
    const root = fixture.nativeElement as HTMLElement;
    const links = [...root.querySelectorAll<HTMLAnchorElement>('#about-navigation a[rel~="me"]')];
    expect(links.map((link) => link.getAttribute('aria-label'))).toEqual([
      'D. James Poer on LinkedIn',
      'D. James Poer on X',
      'D. James Poer on Facebook',
      'D. James Poer on Bluesky',
    ]);
    expect(root.querySelector('a[href="https://www.facebook.com/djamespoer"]')).not.toBeNull();
    for (const link of links) {
      expect(link.target).toBe('_blank');
      expect(link.rel).toBe('me noopener noreferrer');
      expect(link.querySelector('.site-header__social-icon')?.getAttribute('aria-hidden')).toBe(
        'true',
      );
      expect(link.querySelector('app-bedlam')).toBeNull();
    }
  });
  it('keeps Work restricted to employment history and makes project case studies available separately', () => {
    expect(component.work.map((link) => link.path)).toEqual([
      '/work/exl',
      '/work/ips',
      '/work/tcc',
      '/work/dr',
    ]);
    expect(component.caseStudies.map((link) => link.path)).toEqual([
      '/work/djamespoer',
      '/thingamajob',
      '/buildometer',
      '/case-studies/shady-white-van',
      '/a-z',
      '/case-studies/exl',
      '/case-studies/ips',
      '/case-studies/tcc',
      '/case-studies/dr',
    ]);
  });
  it('offers Thingamajob under Case Studies with a current-page state', async () => {
    await TestBed.inject(Router).navigateByUrl('/thingamajob');
    fixture.detectChanges();
    await fixture.whenStable();
    const link = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(
      '#case-studies-navigation a[href="/thingamajob"]',
    );
    expect(link?.textContent?.trim()).toBe('Thingamajob');
    expect(link?.getAttribute('aria-current')).toBe('page');
    expect(
      (fixture.nativeElement as HTMLElement).querySelector(
        'nav[aria-label="Primary"] > ul > li > a[href="/thingamajob"]',
      ),
    ).toBeNull();
  });
  it('promotes Consulting to the first About entry and identifies the current page', async () => {
    await TestBed.inject(Router).navigateByUrl('/consulting');
    fixture.detectChanges();
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const link = root.querySelector<HTMLAnchorElement>('#about-navigation li:first-child a');
    expect(link?.getAttribute('href')).toBe('/consulting');
    expect(link?.textContent?.trim()).toBe('Consulting');
    expect(link?.getAttribute('aria-current')).toBe('page');
  });
  it('opens the existing Coffee challenge from About and returns focus to visible menu triggers', async () => {
    const root = fixture.nativeElement as HTMLElement;
    const about = root.querySelector<HTMLButtonElement>('[aria-controls="about-navigation"]')!;
    about.click();
    fixture.detectChanges();
    const coffee = root.querySelector<HTMLButtonElement>(
      '#about-navigation button[aria-haspopup="dialog"]',
    )!;
    coffee.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.coffee.opened()).toBe(true);
    expect(fixture.componentInstance.openSection()).toBeNull();
    fixture.componentInstance.coffee.close();
    await Promise.resolve();
    expect(document.activeElement).toBe(about);
    const menu = root.querySelector<HTMLButtonElement>('.site-header__menu')!;
    menu.click();
    fixture.detectChanges();
    about.click();
    fixture.detectChanges();
    coffee.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.mobileOpen()).toBe(false);
    fixture.componentInstance.coffee.close();
    await Promise.resolve();
    expect(document.activeElement).toBe(menu);
  });

  it('keeps theme selection out of primary navigation', () => {
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[aria-controls="theme-navigation"]'),
    ).toBeNull();
  });
  it('puts work history last and preserves About destinations', async () => {
    const root = fixture.nativeElement as HTMLElement;
    expect(
      Array.from(
        root.querySelectorAll('.site-header__nav-list > li > button[aria-controls]'),
        (button) => button.textContent?.trim(),
      ),
    ).toEqual(['About', 'Case Studies', 'Masterclass', 'Blognostisphere', 'Work History']);
    // SCRUM-47: the coffee challenge is an action, not a section menu; it follows the menus.
    const coffee = root.querySelector('.site-header__nav-list > li:nth-last-child(2) > button')!;
    expect(coffee.textContent?.trim()).toBe('Coffee?');
    // SCRUM-262: Sign in comes last, and prerendered pages always start with it.
    const account = root.querySelector<HTMLAnchorElement>('.site-header__nav-list > li:last-child > a')!;
    expect(account.textContent?.trim()).toBe('Sign in');
    expect(account.getAttribute('href')).toBe('/sign-in');
    expect(coffee.getAttribute('aria-haspopup')).toBe('dialog');
    const about = root.querySelector<HTMLButtonElement>('[aria-controls="about-navigation"]')!;
    const list = root.querySelector<HTMLUListElement>('#about-navigation')!;
    expect(list.hidden).toBe(true);
    about.click();
    fixture.detectChanges();
    expect(about.getAttribute('aria-expanded')).toBe('true');
    expect(list.hidden).toBe(false);
    const links = Array.from(list.querySelectorAll('a'));
    expect(links.map((link) => link.textContent?.trim())).toEqual([
      'Consulting',
      'About',
      'Resume',
      'Contact',
      'LinkedIn',
      'X',
      'Facebook',
      'Bluesky',
    ]);
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/consulting',
      '/about',
      '/resume',
      'mailto:djamespoer@djamespoer.com',
      'https://www.linkedin.com/in/djamespoer',
      'https://x.com/djamespoer',
      'https://www.facebook.com/djamespoer',
      'https://bsky.app/profile/djamespoer.com',
    ]);
    about.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(list.hidden).toBe(true);
    expect(document.activeElement).toBe(about);
    await TestBed.inject(Router).navigateByUrl('/about');
    fixture.detectChanges();
    expect(links.find(link => link.getAttribute('href') === '/about')?.getAttribute('aria-current')).toBe('page');
  });
  it('lists James\'s projects first, then employer case studies, and marks the current one', async () => {
    await TestBed.inject(Router).navigateByUrl('/work/djamespoer');
    await fixture.whenStable();
    fixture.detectChanges();
    const links = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLAnchorElement>(
        '#case-studies-navigation a',
      ),
    );
    expect(links.map((link) => link.textContent?.trim())).toEqual([
      'djamespoer.com',
      'Thingamajob',
      'Buildometer',
      'Shady White Van',
      'A–Z Testing',
      'EXL / LifePRO',
      'IPS / PowerSchool',
      'TCC Software Solutions',
      'Dreyer & Reinbold',
    ]);
    const current = links.find((link) => link.getAttribute('href') === '/work/djamespoer');
    expect(current?.getAttribute('aria-current')).toBe('page');
  });
  let component: Header;
  let fixture: ComponentFixture<Header>;

  afterEach(() => vi.unstubAllGlobals());
  beforeEach(async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }));
    await TestBed.configureTestingModule({
      imports: [Header],
      providers: [provideRouter(routes)],
    }).compileComponents();

    fixture = TestBed.createComponent(Header);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('uses native disclosure buttons, exclusive sections and Escape focus recovery', () => {
    const root = fixture.nativeElement as HTMLElement;
    const work = root.querySelector<HTMLButtonElement>('[aria-controls="work-navigation"]')!;
    const masterclass = root.querySelector<HTMLButtonElement>(
      '[aria-controls="masterclass-navigation"]',
    )!;
    const list = root.querySelector<HTMLUListElement>('#work-navigation')!;
    expect(list.hidden).toBe(true);
    work.click();
    fixture.detectChanges();
    expect(work.getAttribute('aria-expanded')).toBe('true');
    expect(list.hidden).toBe(false);
    masterclass.click();
    fixture.detectChanges();
    expect(list.hidden).toBe(true);
    masterclass.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(component.openSection()).toBeNull();
    expect(document.activeElement).toBe(masterclass);
    expect(root.querySelector('[role="menu"]')).toBeNull();
  });

  it('closes a disclosure when focus leaves navigation', () => {
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('[aria-controls="work-navigation"]')!.click();
    fixture.detectChanges();
    root.querySelector('nav')!.dispatchEvent(
      new FocusEvent('focusout', {
        bubbles: true,
        relatedTarget: root.querySelector('.site-header__home'),
      }),
    );
    fixture.detectChanges();
    expect(component.openSection()).toBeNull();
  });

  it('keeps a touched link available through null focus loss, then closes after navigation', async () => {
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('.site-header__menu')!.click();
    const work = root.querySelector<HTMLButtonElement>('[aria-controls="work-navigation"]')!;
    work.click();
    fixture.detectChanges();
    const link = root.querySelector<HTMLAnchorElement>('#work-navigation a[href="/work/exl"]')!;
    link.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    work.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }));
    fixture.detectChanges();
    expect(root.querySelector<HTMLUListElement>('#work-navigation')!.hidden).toBe(false);
    link.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(TestBed.inject(Router).url).toBe('/work/exl');
    expect(component.openSection()).toBeNull();
    expect(component.mobileOpen()).toBe(false);
  });

  it('dismisses a disclosure on an outside pointer press even without a focusable target', () => {
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('[aria-controls="work-navigation"]')!.click();
    fixture.detectChanges();
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    fixture.detectChanges();
    expect(component.openSection()).toBeNull();
  });

  it('supports mobile menu state and nested disclosure without viewport JavaScript', async () => {
    const root = fixture.nativeElement as HTMLElement;
    const menu = root.querySelector<HTMLButtonElement>('.site-header__menu')!;
    menu.click();
    fixture.detectChanges();
    expect(menu.getAttribute('aria-expanded')).toBe('true');
    expect(root.querySelector('nav')?.classList.contains('site-header__nav--open')).toBe(true);
    root.querySelector<HTMLButtonElement>('[aria-controls="work-navigation"]')!.click();
    fixture.detectChanges();
    expect(component.openSection()).toBe('work');
    menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(component.mobileOpen()).toBe(true);
    menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(component.mobileOpen()).toBe(false);
    expect(document.activeElement).toBe(menu);
    menu.click();
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl('/work/tcc');
    fixture.detectChanges();
    expect(component.mobileOpen()).toBe(false);
  });

  it('has unique control targets and marks the exact Work route current', async () => {
    await TestBed.inject(Router).navigateByUrl('/work/exl');
    await fixture.whenStable();
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const ids = Array.from(root.querySelectorAll('[id]'), (element) => element.id);
    expect(new Set(ids).size).toBe(ids.length);
    root.querySelectorAll('[aria-controls]').forEach((button) => {
      expect(root.querySelector(`#${button.getAttribute('aria-controls')}`)).not.toBeNull();
    });
    expect(root.querySelector('[href="/work/exl"]')?.getAttribute('aria-current')).toBe('page');
    expect(root.querySelector('[href="/work"]')).toBeNull();
  });

  it('names the icon-only menu toggle and hides the decorative SVG from assistive technology', () => {
    const root = fixture.nativeElement as HTMLElement;
    const menu = root.querySelector<HTMLButtonElement>('.site-header__menu')!;
    expect(menu.getAttribute('aria-label')).toBe('Menu');
    expect(menu.textContent?.trim()).toBe('');
    expect(menu.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(menu.querySelector('svg')?.getAttribute('focusable')).toBe('false');
    expect(root.querySelectorAll('#primary-navigation')).toHaveLength(1);
  });

  it('uses the ASCII Resume label for the resume selector', () => {
    const root = fixture.nativeElement as HTMLElement;
    const resume = root.querySelector<HTMLAnchorElement>('a[href="/resume"]');
    expect(resume?.textContent?.trim()).toBe('Resume');
    expect(resume?.getAttribute('href')).toBe('/resume');
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should expose the approved primary navigation and utility link', async () => {
    await TestBed.inject(Router).navigateByUrl('/');
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const navigation = compiled.querySelector<HTMLElement>('nav[aria-label="Primary"]');
    const home = compiled.querySelector<HTMLAnchorElement>('.site-header__home');
    const navigationLinks = Array.from(
      navigation?.querySelectorAll<HTMLAnchorElement>('#masterclass-navigation a') ?? [],
    );
    const linkedin = compiled.querySelector<HTMLAnchorElement>(
      '#about-navigation a[href="https://www.linkedin.com/in/djamespoer"]',
    );

    expect(home?.textContent?.trim()).toBe('djamespoer.com');
    expect(home?.getAttribute('aria-label')).toBe('djamespoer.com — Home');
    expect(home?.getAttribute('href')).toBe('/');
    expect(compiled.querySelector('[aria-label="Pause living identity"]')).toBeNull();
    expect(navigation?.querySelector('a[href="/"]')).toBeNull();
    expect(home?.querySelector('app-bedlam')).not.toBeNull();
    expect(home?.getAttribute('aria-current')).toBe('page');
    expect(navigation?.contains(home ?? null)).toBe(false);
    expect(navigationLinks.map((link) => link.textContent?.trim())).toEqual([
      'Masterclass in Engineering',
      'Masterclass in UX & Product',
      'Masterclass in Accessibility',
      'Masterclass in AI & Innovation',
      'Masterclass in Creative Design',
      'Masterclass in Impact',
    ]);
    expect(navigationLinks.map((link) => link.getAttribute('href'))).toEqual([
      '/engineering',
      '/ux-product',
      '/accessibility',
      '/ai',
      '/creative',
      '/impact',
    ]);
    expect(linkedin).not.toBeNull();
    expect(navigation?.contains(linkedin ?? null)).toBe(true);
    expect(linkedin?.getAttribute('target')).toBe('_blank');
    expect(linkedin?.getAttribute('rel')).toBe('me noopener noreferrer');

    await TestBed.inject(Router).navigateByUrl('/engineering');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(home?.hasAttribute('aria-current')).toBe(false);
    expect(navigationLinks[0]?.getAttribute('aria-current')).toBe('page');
  });
});
