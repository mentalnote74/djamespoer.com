import { TestBed } from '@angular/core/testing';
import { DOCUMENT } from '@angular/common';
import { TipApi, TipStandIn, WorkerTipApi } from './tip-api';

describe('TipApi (SCRUM-245/246 boundary)', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('uses the stand-in on the dev server, so no Stripe call can happen there', () => {
    expect(TestBed.inject(TipApi)).toBeInstanceOf(TipStandIn);
  });

  it('the Worker client follows only Stripe-hosted checkout URLs', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const api = new WorkerTipApi();
    const request = { amount: 5, note: 'hi', idempotencyKey: 'a'.repeat(20) };
    fetchMock.mockResolvedValueOnce(Response.json({ url: 'https://checkout.stripe.com/c/pay/x' }));
    expect(await api.createSession(request)).toEqual({ url: 'https://checkout.stripe.com/c/pay/x' });
    expect(fetchMock.mock.calls[0][0]).toBe('/api/tip/session');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual(request);
    fetchMock.mockResolvedValueOnce(Response.json({ url: 'https://evil.test/' }));
    expect(await api.createSession(request)).toEqual({ error: 'unavailable' });
    fetchMock.mockResolvedValueOnce(Response.json({ error: 'rate_limited' }, { status: 429 }));
    expect(await api.createSession(request)).toEqual({ error: 'rate_limited' });
    fetchMock.mockRejectedValueOnce(new TypeError('offline'));
    expect(await api.createSession(request)).toEqual({ error: 'unavailable' });
    fetchMock.mockResolvedValueOnce(Response.json({ status: 'paid' }));
    expect(await api.status('cs_test_abc')).toBe('paid');
    expect(fetchMock.mock.calls.at(-1)![0]).toBe('/api/tip/session/cs_test_abc');
    fetchMock.mockRejectedValueOnce(new TypeError('offline'));
    expect(await api.status('cs_test_abc')).toBeNull();
  });

  it('the stand-in plays every state from ?tip-demo', async () => {
    vi.useFakeTimers();
    const search = { value: '' };
    TestBed.configureTestingModule({
      providers: [{ provide: DOCUMENT, useValue: { location: { get search() { return search.value; } } } }],
    });
    const api = TestBed.runInInjectionContext(() => new TipStandIn());
    const run = async <T>(p: Promise<T>) => {
      await vi.runAllTimersAsync();
      return p;
    };
    const request = { amount: 5, idempotencyKey: 'a'.repeat(20) };
    expect(await run(api.createSession(request))).toEqual({ url: '/?coffee=thanks&session_id=cs_test_demopaid000' });
    search.value = '?tip-demo=rate_limited';
    expect(await run(api.createSession(request))).toEqual({ error: 'rate_limited' });
    search.value = '?tip-demo=pending';
    const pending = (await run(api.createSession(request))) as { url: string };
    const id = new URL(pending.url, 'https://x.test').searchParams.get('session_id')!;
    expect([await run(api.status(id)), await run(api.status(id)), await run(api.status(id))]).toEqual(['pending', 'pending', 'paid']);
    expect(await run(api.status('cs_test_demoslow000'))).toBe('pending');
    expect(await run(api.status('cs_test_demofailed000'))).toBe('failed');
    expect(await run(api.status('cs_test_demoexpired000'))).toBe('expired');
    expect(await run(api.status('cs_test_other'))).toBeNull();
  });
});
