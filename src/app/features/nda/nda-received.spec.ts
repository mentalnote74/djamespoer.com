import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NdaReceived } from './nda-received';

describe('NdaReceived', () => {
  let fixture: ComponentFixture<NdaReceived>;

  beforeEach(async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ user: null })));
    await TestBed.configureTestingModule({
      imports: [NdaReceived],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(NdaReceived);
    await fixture.whenStable();
  });

  afterEach(() => vi.unstubAllGlobals());

  it('prerenders a sign-in gate and no signer details', () => {
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('h1')?.textContent).toBe('Received agreements');
    const link = root.querySelector<HTMLAnchorElement>('a');
    expect(link?.getAttribute('href')).toBe('/sign-in?next=%2Fnda%2Freceived');
    expect(link?.textContent).toContain('Sign in');
    expect(root.textContent).not.toContain('@');
  });
});