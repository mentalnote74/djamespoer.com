import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { PublicAnalytics } from '../../services/public-analytics';
import { publicEventParameters } from '../../services/public-event-parameters';
import { CoffeeDrawer } from './coffee-drawer';

function result(visitor: number[], james: number[]) {
  const site = (host: string, values: number[]) => ({
    url: 'https://' + host + '/',
    host,
    desktop: null,
    mobile: {
      scores: Object.fromEntries(
        ['performance', 'accessibility', 'bestPractices', 'seo']
          .slice(0, values.length)
          .map((key, i) => [key, values[i]]),
      ),
      reportUrl: 'https://example.invalid',
      fetchedAt: '2026-12-26T00:00:00Z',
    },
  });
  return {
    mode: 'challenge',
    tests: ['mobile'],
    comparable: true,
    visitor: site('google.com', visitor),
    james: site('djamespoer.com', james),
  };
}
describe('Google coffee prediction', () => {
  const track = vi.fn();
  let drawer: CoffeeDrawer;
  const request = vi.fn();
  beforeEach(() => {
    track.mockReset();
    request.mockReset();
    vi.stubGlobal('fetch', request);
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: PublicAnalytics, useValue: { track } }],
    });
    drawer = TestBed.createComponent(CoffeeDrawer).componentInstance;
  });
  afterEach(() => vi.unstubAllGlobals());
  const submit = () => drawer.submit(new Event('submit'));
  async function run(body: unknown) {
    request.mockResolvedValueOnce(Response.json(body));
    drawer.choose('mobile');
    await vi.waitFor(() => expect(drawer.phase()).not.toBe('scanning'));
  }
  it('requires a prediction and compares categories rather than score totals', async () => {
    drawer.editSite('WWW.Google.com/?source=private');
    submit();
    drawer.choose('mobile');
    expect(request).not.toHaveBeenCalled();
    drawer.pick.set('google');
    await run(result([80, 81, 82, 1], [79, 80, 81, 100]));
    expect(JSON.parse(request.mock.calls[0][1].body)).toMatchObject({
      url: 'https://google.com/',
      tests: ['mobile'],
    });
    expect(drawer.verdict()).toBe('james_buys');
    expect(drawer.tallyText()).toContain('Google won 3');
    for (const [event, params] of track.mock.calls)
      expect(publicEventParameters(event, params, (x) => x)).toMatchObject({
        prediction: 'google',
      });
    expect(track).toHaveBeenCalledWith(
      'coffee_result',
      expect.objectContaining({
        verdict: 'james_buys',
        matchups_won_visitor: 3,
        matchups_won_james: 1,
      }),
    );
    drawer.playGoogle(new Event('click'));
    expect(drawer.pick()).toBeNull();
    drawer.pick.set('google');
    await run(result([70, 80, 81, 99], [99, 99, 99, 100]));
    expect(drawer.verdict()).toBe('visitor_buys');
    expect(track).toHaveBeenCalledWith(
      'coffee_retest',
      expect.objectContaining({ test_set: 'mobile' }),
    );
  });
  it('splits equal wins', async () => {
    drawer.playGoogle(new Event('click'));
    drawer.pick.set('james');
    await run(result([90, 80, 99, 99], [80, 90, 99, 99]));
    expect(drawer.verdict()).toBe('tie');
  });
  const complete = result([90, 91, 92, 93], [80, 81, 82, 83]);
  it.each([
    result([90, 91], [80, 81, 82, 83]),
    result([101, 91, 92, 93], [80, 81, 82, 83]),
    { ...complete, comparable: false },
    { ...complete, comparable: undefined },
    { ...complete, error: 'unreachable' },
    { ...complete, james: null },
    { ...complete, tests: ['desktop'] },
  ])('withholds incomplete or mismatched verdicts', async (body) => {
    drawer.playGoogle(new Event('click'));
    drawer.pick.set('james');
    await run(body);
    expect(drawer.verdict()).toBe('no_verdict');
    expect(track.mock.calls.map((c) => c[0])).not.toContain('coffee_result');
  });
  it('retries the same pick and test after timeout', async () => {
    drawer.playGoogle(new Event('click'));
    drawer.pick.set('james');
    await run({ error: 'timeout' });
    request.mockResolvedValueOnce(Response.json(complete));
    drawer.retry(new Event('click'));
    await vi.waitFor(() => expect(drawer.phase()).toBe('result'));
    expect(request.mock.calls[0][1].body).toBe(request.mock.calls[1][1].body);
    expect(drawer.verdict()).toBe('visitor_buys');
  });
  it('keeps ordinary challenges and solo scans independent of the pick', async () => {
    drawer.playGoogle(new Event('click'));
    drawer.pick.set('james');
    drawer.editSite('example.com');
    submit();
    expect(drawer.googleRound()).toBe(false);
    expect(drawer.pick()).toBeNull();
    await run(complete);
    expect(drawer.verdict()).toBe('james_buys');
    drawer.tryAnother();
    drawer.editSite('djamespoer.com');
    submit();
    await run({ ...complete, mode: 'solo', visitor: null });
    expect(drawer.verdict()).toBe('solo');
  });
});
