import { ApplicationVisit } from './application-visit';

describe('Application visit attribution', () => {
  const home = 'https://djamespoer.com/';
  const key = 'abcd1234abcd1234abcd1234';
  const landing = new URL(home + 'c-1234567890abcdef');
  const inside = new URL(home + 'engineering?campaign=c-1234567890abcdef');
  const view = { sessionStorage: new Map() } as unknown as Window;
  beforeEach(() => {
    const values = new Map<string, string>();
    Object.assign(view, { sessionStorage: { getItem: values.get.bind(values), setItem: values.set.bind(values) } });
  });
  afterEach(() => vi.useRealTimers());
  it('resumes a matching page reload, isolates other links, and rotates after inactivity', () => {
    vi.useFakeTimers();
    const first = new ApplicationVisit();
    first.navigate(view, landing, key);
    const original = first.location(view, home);
    expect(original).toContain('app_ref=' + key);
    const next = new ApplicationVisit();
    next.navigate(view, inside);
    expect(next.location(view, home)).toBe(original);
    vi.advanceTimersByTime(30 * 60 * 1000);
    const rotate = vi.fn();
    const updated = next.location(view, home, false, rotate);
    expect(updated).not.toBe(original);
    expect(rotate).toHaveBeenCalledWith(updated);
    next.navigate(view, new URL(home + 'c-other'));
    expect(next.location(view, home)).toBe(home);
    const direct = new ApplicationVisit();
    direct.navigate(view, new URL(home + 'about?campaign=c-abcdef1234567890'), key);
    expect(direct.location(view, home)).toContain('app_ref=' + key);
    for (const url of [new URL(home), new URL(home + '?campaign=c-other'), landing]) {
      const fresh = new ApplicationVisit();
      fresh.navigate(view, url);
      expect(fresh.location(view, home)).toBe(home);
    }
  });
});
