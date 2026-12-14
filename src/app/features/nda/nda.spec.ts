import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NdaPage } from './nda';
import { NDA_DOCX_PATH, NDA_PDF_PATH } from './nda-contract';

describe('NdaPage', () => {
  let fixture: ComponentFixture<NdaPage>;

  beforeEach(async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({ sitekey: '', templateVersion: '2026-12-14', maxBytes: 10485760 }),
      ),
    );
    await TestBed.configureTestingModule({
      imports: [NdaPage],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(NdaPage);
    await fixture.whenStable();
  });

  afterEach(() => vi.unstubAllGlobals());

  it('offers both agreement files and explains section 15.8 storage', () => {
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('h1')?.textContent).toContain('Mutual non-disclosure agreement');
    const links = [...root.querySelectorAll<HTMLAnchorElement>('.nda__downloads a')];
    expect(links.map((link) => link.getAttribute('href'))).toEqual([NDA_PDF_PATH, NDA_DOCX_PATH]);
    expect(links.map((link) => link.getAttribute('download'))).toEqual([
      'djamespoer-mutual-nda.pdf',
      'djamespoer-mutual-nda.docx',
    ]);
    expect(links.every((link) => link.querySelector('svg')?.getAttribute('aria-hidden') === 'true')).toBe(
      true,
    );
    expect(root.querySelector('label[for="nda-name"]')?.textContent).toContain('Your name');
    expect(root.querySelector('label[for="nda-email"]')?.textContent).toContain('Email');
    expect(root.querySelector('#nda-file')?.getAttribute('accept')).toContain('application/pdf');
    expect(root.querySelector('label[for="nda-consent"]')?.textContent).toContain('section 15.8');
    expect(root.querySelector('button[type="submit"] svg')).not.toBeNull();
  });

  it('announces a missing name and does not show a receipt', () => {
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    fixture.detectChanges();
    const alert = root.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('Enter your name.');
    expect(root.querySelector('#nda-name')?.getAttribute('aria-invalid')).toBe('true');
    expect(root.querySelector('#nda-name')?.getAttribute('aria-describedby')).toBe('nda-error');
    expect(root.textContent).not.toContain('Signed agreement received');
  });
});
