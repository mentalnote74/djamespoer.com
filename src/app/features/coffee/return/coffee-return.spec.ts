import { TestBed } from '@angular/core/testing';
import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { provideRouter } from '@angular/router';
import { CoffeeReturn } from './coffee-return';
import { PublicAnalytics } from '../../../services/public-analytics';
import { RigbyPreferences } from '../../cookie-preferences/rigby-preferences';
import { CoffeeDrawerService } from '../coffee-drawer.service';

const SESSION = 'cs_test_a1B2c3D4e5F6g7';

describe('Coffee return pages (SCRUM-246)', () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  let track: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    localStorage.clear();
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    track = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideLocationMocks(),
        { provide: PublicAnalytics, useValue: { track, rigbySessionState: vi.fn() } },
      ],
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  async function render(kind: 'thanks' | 'cancelled', session?: string) {
    const replace = vi.spyOn(TestBed.inject(Location), 'replaceState');
    const fixture = TestBed.createComponent(CoffeeReturn);
    fixture.componentRef.setInput('kind', kind);
    if (session !== undefined) fixture.componentRef.setInput('session_id', session);
    fixture.detectChanges();
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const settle = async () => {
      await vi.waitFor(() => expect(fixture.componentInstance.view()).not.toBe('confirming'));
      fixture.detectChanges();
    };
    return { fixture, root, replace, settle };
  }

  it('shows paid only from the verified status, with Rigby and his own gold star', async () => {
    fetchMock.mockResolvedValue(Response.json({ status: 'paid' }));
    const { root, replace, settle } = await render('thanks', SESSION);
    await settle();
    expect(fetchMock).toHaveBeenCalledWith('/api/tip/session/' + SESSION, expect.anything());
    expect(replace).toHaveBeenCalledWith('/coffee/thanks');
    expect(root.querySelector('h1')?.textContent).toBe('Thanks for the coffee!');
    expect(root.querySelector('[role="status"]')?.textContent).toContain('Your tip went through');
    expect(root.textContent).toContain('Thank you for the coffee!!!');
    expect(root.textContent).toContain('top of his class at Teddy Bear School');
    const stage = root.querySelector('.coffee-return__stage');
    expect(stage?.getAttribute('aria-hidden')).toBe('true');
    expect(stage?.querySelector('.coffee-return__star')).not.toBeNull();
    expect(track).toHaveBeenCalledWith('tip_completed', { location: 'page-content' });
    expect(JSON.stringify(track.mock.calls)).not.toContain(SESSION);
    expect(root.textContent).not.toMatch(/donat/i);
  });

  it('keeps the text thank-you but hides Rigby when the visitor turned him off', async () => {
    localStorage.setItem('rigby.enabled.v1', 'off');
    TestBed.inject(RigbyPreferences).declined.set(true);
    fetchMock.mockResolvedValue(Response.json({ status: 'paid' }));
    const { root, settle } = await render('thanks', SESSION);
    await settle();
    expect(root.querySelector('h1')?.textContent).toBe('Thanks for the coffee!');
    expect(root.querySelector('.coffee-return__stage')).toBeNull();
  });

  it('a still pose when Rigby is paused', async () => {
    TestBed.inject(RigbyPreferences).paused.set(true);
    fetchMock.mockResolvedValue(Response.json({ status: 'paid' }));
    const { root, settle } = await render('thanks', SESSION);
    await settle();
    expect(root.querySelector('.coffee-return__stage')?.classList.contains('still')).toBe(true);
  });

  it('shows didn\u2019t go through for failed or expired sessions, with no Rigby', async () => {
    fetchMock.mockResolvedValue(Response.json({ status: 'expired' }));
    const { root, settle } = await render('thanks', SESSION);
    await settle();
    expect(root.querySelector('h1')?.textContent).toBe("Payment didn't go through");
    expect(root.querySelector('.coffee-return__stage')).toBeNull();
    expect(track).not.toHaveBeenCalledWith('tip_completed', expect.anything());
  });

  it('keeps confirming while pending, then says the receipt email is the final word', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'Date'] });
    fetchMock.mockImplementation(async () => Response.json({ status: 'pending' }));
    const { fixture, root } = await render('thanks', SESSION);
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
    expect(root.querySelector('h1')?.textContent).toBe('Still confirming…');
    expect(fixture.componentInstance.view()).toBe('confirming');
    await vi.advanceTimersByTimeAsync(22000);
    fixture.detectChanges();
    expect(fixture.componentInstance.view()).toBe('slow');
    expect(root.querySelector('[role="status"]')?.textContent).toContain('receipt email from Stripe is the final word');
    const calls = fetchMock.mock.calls.length;
    expect(calls).toBeGreaterThan(2);
    expect(calls).toBeLessThan(15);
  });

  it('never claims a result without a session ID', async () => {
    const { fixture, root } = await render('thanks');
    fixture.detectChanges();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(fixture.componentInstance.view()).toBe('slow');
    expect(root.querySelector('h1')?.textContent).toBe('Still confirming…');
  });

  it('cancelled says no charge was made and reopens the coffee', async () => {
    const { fixture, root } = await render('cancelled');
    fixture.detectChanges();
    expect(root.querySelector('h1')?.textContent).toBe('No coffee this time');
    expect(root.querySelector('[role="status"]')?.textContent).toContain('no charge was made');
    expect(track).toHaveBeenCalledWith('tip_cancelled', { location: 'page-content' });
    const open = vi.spyOn(TestBed.inject(CoffeeDrawerService), 'open').mockImplementation(() => undefined);
    root.querySelector<HTMLButtonElement>('button')!.click();
    expect(open).toHaveBeenCalledOnce();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
