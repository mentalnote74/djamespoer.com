import {
  BLUES_FLAVORS,
  CHEER_POSES,
  DANCE_DURATION,
  FLAVOR_INKS,
  NOM_POSES,
  REDUCED_HOLD,
  STILL_POSE,
  danceBeats,
  danceEnvelope,
  signaturePose,
} from './rigby-dances';
import { COOKIE_FLAVORS } from './cookie-trail';

describe('Rigby cookie blues', () => {
  it('is one epic routine at the greeting introduction size', () => {
    expect(BLUES_FLAVORS).toEqual([...COOKIE_FLAVORS]);
    expect(FLAVOR_INKS).toHaveLength(COOKIE_FLAVORS.length);
    expect(DANCE_DURATION).toBeGreaterThanOrEqual(5000);
    expect(DANCE_DURATION).toBeLessThanOrEqual(7000);
    expect(REDUCED_HOLD).toBeLessThan(DANCE_DURATION);
    expect(danceEnvelope()).toBeCloseTo(128 * 1.4);
    expect(STILL_POSE).toBe(4);
  });
  it('steps through breakdance poses, a flavor hold, and an orange ending', () => {
    for (let flavor = 0; flavor < COOKIE_FLAVORS.length; flavor++) {
      const beats = danceBeats(flavor);
      expect(beats[0]).toMatchObject({ pose: 0, at: 0 });
      expect(beats.at(-1)?.pose).toBe(15);
      expect(beats.map((beat) => beat.pose)).toEqual(
        expect.arrayContaining([4, 6, 7, 8, 9, 10, 12, 14]),
      );
      for (let index = 1; index < beats.length; index++) {
        expect(beats[index].at).toBeGreaterThan(beats[index - 1].at);
        expect(beats[index].pose).toBeGreaterThanOrEqual(0);
        expect(beats[index].pose).toBeLessThan(16);
      }
    }
    const windmill = hold(danceBeats(0), 7);
    const other = hold(danceBeats(1), 7);
    expect(signaturePose(0)).toBe(7);
    expect(windmill).toBeGreaterThan(other);
    expect(NOM_POSES.has(0)).toBe(true);
    expect(CHEER_POSES.has(12)).toBe(true);
  });
});

function hold(beats: readonly { pose: number; at: number }[], pose: number): number {
  const index = beats.findIndex((beat) => beat.pose === pose);
  const next = beats[index + 1]?.at ?? 1;
  return next - beats[index].at;
}
