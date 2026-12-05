import { TestBed } from '@angular/core/testing';
import { CoffeeReturn } from './coffee-return';
import { PublicAnalytics } from '../../../services/public-analytics';
import { RigbyPreferences } from '../../cookie-preferences/rigby-preferences';
import { TipApi } from '../tip-api';

const SESSION = 'cs_test_a1B2c3D4e5F6g7';

describe('Coffee return states (SCRUM-246, in the drawer since SCRUM-259)', () => {
  let statusMock: ReturnType<typeof vi.fn>;
  let track: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    localStorage.clear();
    statusMock = vi.fn();
    track = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        { provide: PublicAnalytics, useValue: { track, rigbySessionState: vi.fn() } },
        { provide: TipApi, useValue: { createSession: vi.fn(), status: statusMock } },
      ],
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  async function render(kind: 'thanks' | 'cancelled', session?: string) {
    const fixture = TestBed.createComponent(CoffeeReturn);
    fixture.componentRef.setInput('kind', kind);
    if (session !== undefined) fixture.componentRef.setInput('sessionId', session);
    fixture.detectChanges();
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const settle = async () => {
      await vi.waitFor(() => expect(fixture.componentInstance.view()).not.toBe('confirming'));
      fixture.detectChanges();
    };
    return { fixture, root, settle };
  }

  it('shows paid only from the verified status, with Rigby and his own gold star', async () => {
    statusMock.mockResolvedValue('paid');
    const { root, settle } = await render('thanks', SESSION);
    await settle();
    expect(statusMock).toHaveBeenCalledWith(SESSION);
    expect(root.querySelector('h2')?.textContent).toBe('Thanks for the coffee!');
    expect(root.querySelector('[role="status"]')?.textContent).toContain('Your tip went through');
    expect(root.textContent).toContain('Thank you for the coffee!!!');
    expect(root.textContent).toContain('top of his class at Teddy Bear School');
    const stage = root.querySelector('.coffee-return__stage');
    expect(stage?.getAttribute('aria-hidden')).toBe('true');
    expect(stage?.querySelector('.coffee-return__star')).not.toBeNull();
    expect(track).toHaveBeenCalledWith('tip_completed', { location: 'coffee-drawer' });
    expect(JSON.stringify(track.mock.calls)).not.toContain(SESSION);
    expect(root.textContent).not.toMatch(/donat/i);
  });

  it('keeps the text thank-you but hides Rigby when the visitor turned him off', async () => {
    localStorage.setItem('rigby.enabled.v1', 'off');
    TestBed.inject(RigbyPreferences).declined.set(true);
    statusMock.mockResolvedValue('paid');
    const { root, settle } = await render('thanks', SESSION);
    await settle();
    expect(root.querySelector('h2')?.textContent).toBe('Thanks for the coffee!');
    expect(root.querySelector('.coffee-return__stage')).toBeNull();
  });

  it('a still pose when Rigby is paused', async () => {
    TestBed.inject(RigbyPreferences).paused.set(true);
    statusMock.mockResolvedValue('paid');
    const { root, settle } = await render('thanks', SESSION);
    await settle();
    expect(root.querySelector('.coffee-return__stage')?.classList.contains('still')).toBe(true);
  });

  it('shows didn\u2019t go through for failed or expired sessions, with no Rigby', async () => {
    statusMock.mockResolvedValue('expired');
    const { root, settle } = await render('thanks', SESSION);
    await settle();
    expect(root.querySelector('h2')?.textContent).toBe("Payment didn't go through");
    expect(root.querySelector('.coffee-return__stage')).toBeNull();
    expect(track).not.toHaveBeenCalledWith('tip_completed', expect.anything());
  });

  it('keeps confirming while pending, then says the receipt email is the final word', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'Date'] });
    statusMock.mockResolvedValue('pending');
    const { fixture, root } = await render('thanks', SESSION);
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
    expect(root.querySelector('h2')?.textContent).toBe('Still confirming…');
    expect(fixture.componentInstance.view()).toBe('confirming');
    await vi.advanceTimersByTimeAsync(22000);
    fixture.detectChanges();
    expect(fixture.componentInstance.view()).toBe('slow');
    expect(root.querySelector('[role="status"]')?.textContent).toContain('receipt email from Stripe is the final word');
    const calls = statusMock.mock.calls.length;
    expect(calls).toBeGreaterThan(2);
    expect(calls).toBeLessThan(15);
  });

  it('never claims a result without a session ID', async () => {
    const { fixture, root } = await render('thanks');
    fixture.detectChanges();
    expect(statusMock).not.toHaveBeenCalled();
    expect(fixture.componentInstance.view()).toBe('slow');
    expect(root.querySelector('h2')?.textContent).toBe('Still confirming…');
  });

  it('cancelled says no charge was made and goes back to the coffee', async () => {
    const { fixture, root } = await render('cancelled');
    fixture.detectChanges();
    expect(root.querySelector('h2')?.textContent).toBe('No coffee this time');
    expect(root.querySelector('[role="status"]')?.textContent).toContain('nothing was charged');
    expect(track).toHaveBeenCalledWith('tip_cancelled', { location: 'coffee-drawer' });
    const leave = vi.fn();
    fixture.componentInstance.leave.subscribe(leave);
    root.querySelector<HTMLButtonElement>('button')!.click();
    expect(leave).toHaveBeenCalledOnce();
    expect(statusMock).not.toHaveBeenCalled();
  });
});
