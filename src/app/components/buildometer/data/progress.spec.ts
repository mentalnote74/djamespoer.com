import { completionLabel, progressPresentation } from './progress';

describe('whole-percent completion labels', () => {
  it.each([
    [800, 1201, '67%'],
    [664, 1000, '66%'],
    [665, 1000, '67%'],
    [29, 200, '15%'],
    [999, 1000, '99%'],
    [19999, 20000, '99%'],
    [1201, 1201, '100%'],
    [0, 1201, '0%'],
    [0, 0, '\u2014%'],
    [1202, 1201, '\u2014%'],
    [null, 1201, '\u2014%'],
  ])('formats %s of %s without modifying the observation: %s', (shipped, total, label) => {
    expect(completionLabel(shipped, total)).toBe(label);
  });
  it('rounds directly from counts, not from the previously rounded decimal', () => {
    const raw = progressPresentation({ observedAt: '2026-10-19T00:10:06Z', shipped: 6649, total: 10000 });
    expect(raw.percent).toBe(66.5);
    expect(completionLabel(raw.shipped, raw.total)).toBe('66%');
  });
});
describe('SCRUM-173 progress provenance and freshness', () => {
  const now = Date.parse('2026-11-06T20:00:00Z');
  const sample = {
    observedAt: '2026-10-19T00:10:06Z',
    shipped: 152,
    total: 395,
    latestEligibleReleaseAt: '2026-11-06T17:43:39Z',
  };
  it('keeps the real date and value while identifying a newer verified eligible release', () => {
    const p = progressPresentation(sample, now);
    expect(p.percent).toBe(38.5);
    expect(p.state).toBe('stale');
    expect(p.observedAt).toBe('2026-10-19T00:10:06.000Z');
    expect(p.label).toContain('Oct 18, 2026');
    expect(p.label).toContain('EDT');
  });
  it('is reconciled only through the recorded release, never arbitrary elapsed age', () => {
    expect(progressPresentation({ ...sample, observedAt: '2026-11-06T18:00:00Z' }, now).state).toBe(
      'current',
    );
    expect(
      progressPresentation({ ...sample, latestEligibleReleaseAt: '2026-10-18T10:00:00Z' }, now)
        .state,
    ).toBe('current');
    expect(progressPresentation({ ...sample, latestEligibleReleaseAt: undefined }, now).state).toBe(
      'unverified',
    );
  });
  it.each([
    null,
    {},
    { ...sample, observedAt: 'invalid' },
    { ...sample, observedAt: '2027-01-01' },
    { ...sample, total: 0 },
    { ...sample, shipped: 396 },
    { ...sample, shipped: -1 },
    { ...sample, shipped: 1.5 },
  ])('shows neutral unavailable values for missing/invalid observation %j', (input) => {
    const p = progressPresentation(input, now);
    expect(p.percent).toBeNull();
    expect(p.observedAt).toBeNull();
    expect(p.state).toBe('unavailable');
  });
  it('repeated fetches and rebuilds cannot advance the observed date', () => {
    const first = progressPresentation(sample, now),
      later = progressPresentation(sample, now + 86400000);
    expect(later.observedAt).toBe(first.observedAt);
    expect(later.percent).toBe(first.percent);
    expect(sample.observedAt).toBe('2026-10-19T00:10:06Z');
  });
  it('SCRUM-231: shows the latest daily Jira check, not only the last change', () => {
    const p = progressPresentation({ ...sample, checkedAt: '2026-11-06T15:01:00Z' }, now);
    expect(p.observedAt).toBe('2026-11-06T15:01:00.000Z');
    expect(p.label).toContain('Nov 6, 2026');
    // A check before the change, or in the future, never moves the date.
    expect(progressPresentation({ ...sample, checkedAt: '2026-10-01T00:00:00Z' }, now).observedAt).toBe(
      '2026-10-19T00:10:06.000Z',
    );
    expect(progressPresentation({ ...sample, checkedAt: '2027-01-01T00:00:00Z' }, now).observedAt).toBe(
      '2026-10-19T00:10:06.000Z',
    );
  });
});
