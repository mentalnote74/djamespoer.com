import {
  BLUES_CELLS,
  BOUNDS,
  DANCE_SPOTS,
  REDUCED_HOLD,
  STILL_STEP,
  SIGNATURE_MOVES,
  bluesCell,
  danceEnvelope,
  danceRoutine,
  signatureMove,
} from './rigby-dances';
import { COOKIE_FLAVORS } from './cookie-trail';

const length = (steps: readonly { ms: number }[]) => steps.reduce((sum, step) => sum + step.ms, 0);

describe('Rigby cookie blues', () => {
  it('plays at the greeting introduction size from his painted frames', () => {
    expect(danceEnvelope()).toBeCloseTo(128 * 1.4);
    expect(BLUES_CELLS).toHaveLength(16);
    for (let flavor = 0; flavor < COOKIE_FLAVORS.length; flavor++) {
      const { intro, loop, outro } = danceRoutine(flavor);
      for (const step of [...intro, ...loop, ...outro]) {
        expect(BOUNDS[step.sheet][step.frame]).toBeDefined();
        // Every blue frame has a recolored cell to show.
        if (step.blue > 0) expect(bluesCell(step)).toBeGreaterThanOrEqual(0);
      }
    }
    expect(bluesCell(STILL_STEP)).toBeGreaterThanOrEqual(0);
    expect(STILL_STEP.ms).toBe(REDUCED_HOLD);
  });

  it('eats, swells blue, breakdances on a seamless loop, and deflates to orange', () => {
    const { intro, loop, outro } = danceRoutine(0);
    expect(intro[0]).toMatchObject({ move: 'Eat', blue: 0, say: 'nom' });
    expect(intro.some((step) => step.say === 'cheer')).toBe(true);
    expect(intro.at(-1)?.to).toEqual(DANCE_SPOTS[0]);
    expect(new Set(loop.map((step) => step.move))).toEqual(
      new Set([
        'Toprock',
        'Leap',
        'Drop',
        'Six-step',
        'Backspin',
        'Headspin',
        'Freeze',
        'Windmill',
        'Airchair',
        'Cool',
      ]),
    );
    expect(loop.every((step) => step.blue === 1)).toBe(true);
    expect(loop[0].from).toEqual(DANCE_SPOTS[0]);
    expect(loop.at(-1)?.to).toEqual(DANCE_SPOTS[0]);
    expect(new Set(loop.map((step) => step.to)).size).toBe(DANCE_SPOTS.length);
    expect(length(loop)).toBeGreaterThan(10000);
    expect(outro.at(-1)).toMatchObject({ blue: 0, sheet: 'tricks', frame: 0 });
  });

  it('lets each cookie flavor stretch one signature move', () => {
    expect(signatureMove(0)).toBe(SIGNATURE_MOVES[0]);
    const held = (flavor: number, move: string) =>
      length(danceRoutine(flavor).loop.filter((step) => step.move === move));
    expect(held(0, 'Backspin')).toBeGreaterThan(held(1, 'Backspin'));
    expect(held(1, 'Headspin')).toBeGreaterThan(held(0, 'Headspin'));
  });
});
