import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { applicationCardScriptId } from '../../content/campaign-path';
import { PageMeCard } from './page-me-card';

const employerRecord = (code: string) => JSON.stringify({
  code,
  fallback: 'c-r4v8',
  intro: {
    title: 'A tailored introduction',
    subtitle: 'Front-End Architect',
    children: ['Here is the work that matches ', { tag: 'strong', children: ['your role'] }, '.', 'Here is how I would start.'],
    actions: [
      { label: 'Explore the proof', href: '/work/djamespoer', icon: 'arrow' },
      { label: 'Email me', href: 'mailto:djamespoer@djamespoer.com', icon: 'mail' },
    ],
  },
});

const recordScript = (code: string) =>
  `<script type="application/json" id="${applicationCardScriptId}" data-code="${code}">${employerRecord(code)}</script>`;

async function renderCard(path: string, code?: string): Promise<HTMLElement> {
  TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', children: [] }])] });
  await TestBed.inject(Router).navigateByUrl(path + (code ? '?campaign=' + code : ''));
  const fixture = TestBed.createComponent(PageMeCard);
  fixture.componentRef.setInput('code', code);
  fixture.componentRef.setInput('page', path);
  await fixture.whenStable();
  return fixture.nativeElement;
}

describe('PageMeCard', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.getElementById(applicationCardScriptId)?.remove();
  });

  it('shows the default card without adding a second h1', async () => {
    const root = await renderCard('/about');
    expect(root.querySelector('h1')).toBeNull();
    expect(root.querySelector('h2')?.textContent).toContain('James Poer');
    expect(root.querySelector('.profile-actions a')?.getAttribute('href')).toBe('/#current-work');
    expect(root.querySelector('summary')?.textContent).toContain('Paste a job posting');
  });

  it("shows the employer's card from the page the visitor arrived on", async () => {
    document.head.insertAdjacentHTML('beforeend', recordScript('c-first1'));
    const load = vi.fn();
    vi.stubGlobal('fetch', load);
    const root = await renderCard('/about', 'c-first1');
    expect(root.textContent).toContain('A tailored introduction');
    expect(root.querySelector('.profile-actions a')?.getAttribute('href'))
      .toBe('/work/djamespoer?campaign=c-first1');
    expect(Array.from(root.querySelectorAll('.home-profile > p:not(.home-profile__subtitle)'), p => p.textContent?.trim()))
      .toEqual(['Here is the work that matches your role.', 'Here is how I would start.']);
    expect(load).not.toHaveBeenCalled();
  });

  it("reads the employer's page again after a full page load", async () => {
    const load = vi.fn().mockResolvedValue(new Response(recordScript('c-again1')));
    vi.stubGlobal('fetch', load);
    const root = await renderCard('/about', 'c-again1');
    expect(load).toHaveBeenCalledWith('/c-again1');
    expect(root.textContent).toContain('A tailored introduction');
  });

  it("looks a referral card up by its code when the page carries nothing else", async () => {
    document.head.insertAdjacentHTML('beforeend',
      `<script type="application/json" id="${applicationCardScriptId}" data-code="c-refer1"></script>`);
    const load = vi.fn().mockResolvedValue(new Response(employerRecord('c-refer1')));
    vi.stubGlobal('fetch', load);
    const root = await renderCard('/about', 'c-refer1');
    expect(load).toHaveBeenCalledWith('/api/referrals/card/c-refer1');
    expect(root.textContent).toContain('A tailored introduction');
  });

  it('falls back to the default card when the employer page is unavailable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const root = await renderCard('/about', 'c-offline1');
    expect(root.textContent).toContain('Paste a job posting');
  });

  it('has no collapse on /thingamajob, where the tool is already open', async () => {
    const root = await renderCard('/thingamajob');
    expect(root.querySelector('.profile-actions')).not.toBeNull();
    expect(root.querySelector('details')).toBeNull();
  });
});
