import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CoffeeTip } from './coffee-tip';
import { PublicAnalytics } from '../../../services/public-analytics';
import { TipApi } from '../tip-api';

describe('Coffee tip section (SCRUM-245)', () => {
  let createSession: ReturnType<typeof vi.fn>;
  let track: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    createSession = vi.fn();
    track = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: PublicAnalytics, useValue: { track } },
        { provide: TipApi, useValue: { createSession, status: vi.fn() } },
      ],
    });
  });

  function render() {
    const fixture = TestBed.createComponent(CoffeeTip);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    return { fixture, root, tip: fixture.componentInstance };
  }

  it('is a labelled h3 section with a radio group, $5 preselected and an optional note', () => {
    const { root } = render();
    expect(root.querySelector('section')?.getAttribute('aria-labelledby')).toBe('coffee-tip-heading');
    expect(root.querySelector('h3')?.textContent).toBe('Buy James a coffee');
    expect(root.querySelector('legend')?.textContent).toBe('How big a coffee?');
    const radios = [...root.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
    expect(radios.map((r) => r.parentElement?.textContent?.trim())).toEqual(['$3', '$5', '$10', '$25', 'Other']);
    expect(radios.find((r) => r.checked)?.value).toBe('5');
    expect(root.querySelector('label[for="tip-note"]')?.textContent).toContain('(optional)');
    expect(root.querySelector('textarea')?.getAttribute('maxlength')).toBe('280');
    expect(root.querySelector('button[type="submit"]')?.textContent).toContain('Continue to secure checkout · $5');
    expect(root.textContent).not.toMatch(/donat/i);
  });

  it('asks for a whole-dollar Other amount from $3 to $500 before checkout', async () => {
    const { fixture, root } = render();
    root.querySelectorAll<HTMLInputElement>('input[type="radio"]')[4].click();
    fixture.detectChanges();
    const other = root.querySelector<HTMLInputElement>('#tip-other')!;
    expect(root.querySelector('label[for="tip-other"]')).not.toBeNull();
    other.value = '2';
    other.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const go = root.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    expect(go.getAttribute('aria-disabled')).toBe('true');
    expect(go.textContent).toContain('Enter an amount from $3 to $500');
    go.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(createSession).not.toHaveBeenCalled();
    expect(other.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(other);
    other.value = '40';
    other.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(go.textContent).toContain('$40');
  });

  it('announces the note count politely only near the limit', () => {
    const { fixture, root } = render();
    const note = root.querySelector('textarea')!;
    const live = root.querySelector('[aria-live="polite"]')!;
    note.value = 'x'.repeat(200);
    note.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(live.textContent?.trim()).toBe('');
    expect(root.querySelector('#tip-note-count')?.textContent).toContain('200 / 280');
    note.value = 'x'.repeat(265);
    note.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(live.textContent?.trim()).toBe('20 characters or fewer left.');
    expect(root.querySelector('#tip-note-count')?.textContent).toContain('(15 left)');
  });

  it('goes busy at once, creates one session and leaves for Stripe; GA gets no amount or note', async () => {
    const { fixture, root, tip } = render();
    const leave = vi.spyOn(tip, 'leaveFor').mockImplementation(() => undefined);
    let resolve!: (r: { url: string }) => void;
    createSession.mockReturnValue(new Promise((r) => (resolve = r)));
    const note = root.querySelector('textarea')!;
    note.value = 'Loved it';
    note.dispatchEvent(new Event('input'));
    const go = root.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    go.click();
    go.click();
    fixture.detectChanges();
    expect(go.getAttribute('aria-disabled')).toBe('true');
    expect(go.textContent).toContain('Opening secure checkout');
    expect(createSession).toHaveBeenCalledOnce();
    const body = createSession.mock.calls[0][0];
    expect(body).toMatchObject({ amount: 5, note: 'Loved it' });
    expect(body.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    expect(track).toHaveBeenCalledWith('tip_start', { location: 'coffee-drawer' });
    resolve({ url: 'https://checkout.stripe.com/c/pay/cs_test_1' });
    await vi.waitFor(() => expect(leave).toHaveBeenCalledWith('https://checkout.stripe.com/c/pay/cs_test_1'));
  });

  it('reports a failed session in the status region and lets the visitor try again', async () => {
    const { fixture, root, tip } = render();
    const leave = vi.spyOn(tip, 'leaveFor');
    createSession.mockResolvedValue({ error: 'rate_limited' });
    root.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    await vi.waitFor(() => expect(tip.busy()).toBe(false));
    fixture.detectChanges();
    expect(root.querySelector('[role="status"]')?.textContent).toBe("Easy there, that's a lot of coffee. Try again in a minute.");
    expect(root.querySelector('button[type="submit"]')?.hasAttribute('aria-disabled')).toBe(false);
    expect(leave).not.toHaveBeenCalled();
  });
});
