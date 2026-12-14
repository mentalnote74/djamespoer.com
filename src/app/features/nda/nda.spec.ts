import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NdaPage } from './nda';
import { interiorRoutes } from '../../app.routes.interior';

describe('NDA page', () => {
  let fixture: ComponentFixture<NdaPage>;

  beforeEach(async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        const method = init?.method ?? 'GET';
        const body =
          method === 'POST'
            ? {
                sha256: 'abc123',
                uploadedAt: '2026-12-14T15:04:00.000Z',
                templateVersion: '2026-12-14',
              }
            : { siteKey: 'site-key', templateVersion: '2026-12-14', maxBytes: 10 * 1024 * 1024 };
        return new Response(JSON.stringify(body), {
          status: method === 'POST' ? 201 : 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }),
    );
    await TestBed.configureTestingModule({
      imports: [NdaPage],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(NdaPage);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete window.turnstile;
  });

  it('offers the agreement downloads and the section 15.8 consent', () => {
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('h1')?.textContent).toBe('Mutual Non-Disclosure Agreement');
    expect(
      root.querySelector('a[href="/documents/djamespoer-mutual-nda.pdf"]')?.textContent,
    ).toContain('Download PDF');
    expect(
      root.querySelector('a[href="/documents/djamespoer-mutual-nda.docx"]')?.textContent,
    ).toContain('Download Word');
    expect(root.textContent).toContain('Section 15.8');
    expect(root.querySelector('#nda-consent')).not.toBeNull();
    expect(root.querySelector('button[type="submit"] svg')).not.toBeNull();
  });

  it('names the canonical route and permanently redirects the aliases inside the app', () => {
    const page = interiorRoutes.find((route) => route.path === 'nda');
    expect(page?.title).toContain('Mutual Non-Disclosure Agreement');
    expect(
      interiorRoutes.find((route) => route.path === 'non-disclosure-agreement')?.redirectTo,
    ).toBe('/nda');
    expect(interiorRoutes.find((route) => route.path === 'NDA')?.redirectTo).toBe('/nda');
  });

  it('announces a missing name and rejects a file that is not a PDF', async () => {
    const root = fixture.nativeElement as HTMLElement;
    root
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    fixture.detectChanges();
    expect(root.querySelector('#nda-error')?.textContent).toContain('name');
    expect(root.querySelector('#nda-name')?.getAttribute('aria-invalid')).toBe('true');

    const name = root.querySelector<HTMLInputElement>('#nda-name')!;
    name.value = 'Ada Lovelace';
    name.dispatchEvent(new Event('input'));
    const email = root.querySelector<HTMLInputElement>('#nda-email')!;
    email.value = 'ada@example.test';
    email.dispatchEvent(new Event('input'));
    const fileInput = root.querySelector<HTMLInputElement>('#nda-file')!;
    const bad = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    Object.defineProperty(fileInput, 'files', { value: [bad] });
    fileInput.dispatchEvent(new Event('change'));
    root
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(root.querySelector('#nda-error')?.textContent).toContain('PDF');
    expect(root.querySelector('#nda-file')?.getAttribute('aria-invalid')).toBe('true');
  });

  it('shows the hash and the received time after a signed PDF is accepted', async () => {
    window.turnstile = {
      render(_element, options) {
        options.callback('token');
        return 'widget';
      },
    };
    const root = fixture.nativeElement as HTMLElement;
    const name = root.querySelector<HTMLInputElement>('#nda-name')!;
    name.value = 'Ada Lovelace';
    name.dispatchEvent(new Event('input'));
    const email = root.querySelector<HTMLInputElement>('#nda-email')!;
    email.value = 'ada@example.test';
    email.dispatchEvent(new Event('input'));
    const consent = root.querySelector<HTMLInputElement>('#nda-consent')!;
    consent.checked = true;
    consent.dispatchEvent(new Event('change'));
    const fileInput = root.querySelector<HTMLInputElement>('#nda-file')!;
    const file = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])], 'signed.pdf', {
      type: 'application/pdf',
    });
    Object.defineProperty(fileInput, 'files', { value: [file] });
    fileInput.dispatchEvent(new Event('change'));
    root
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(root.querySelector('#nda-received')?.textContent).toBe('Signed copy received');
    expect(root.textContent).toContain('abc123');
    expect(root.querySelector('time')?.getAttribute('datetime')).toBe('2026-12-14T15:04:00.000Z');
    expect(root.querySelector('form')?.hasAttribute('hidden')).toBe(true);
  });
});
