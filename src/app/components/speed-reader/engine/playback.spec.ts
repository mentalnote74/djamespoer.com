import demo from '../../../content/speedreader-demo.json';
import { buildDemoTimeline } from './demo-timing';
import { contentFromText } from './readable-content';
import { buildReadingPlan, planDurationMs } from './reading-plan';
import { SpeedReaderPlayback, type PlaybackClock } from './playback';
import { MAX_WPM, MIN_WPM, clampWpm } from './speed';

/** A clock the test moves by hand. Timers can be made to fire late. */
class FakeClock implements PlaybackClock {
  time = 0;
  lateBy = 0;
  private nextId = 1;
  private readonly timers = new Map<number, { at: number; callback: () => void }>();

  now(): number {
    return this.time;
  }

  schedule(callback: () => void, delayMs: number): unknown {
    const id = this.nextId++;
    this.timers.set(id, { at: this.time + delayMs + this.lateBy, callback });
    return id;
  }

  cancel(handle: unknown): void {
    this.timers.delete(handle as number);
  }

  get pending(): number {
    return this.timers.size;
  }

  /** Moves time forward, firing each timer at its own due time. */
  advance(ms: number): void {
    const end = this.time + ms;
    for (;;) {
      const next = [...this.timers.entries()].sort((a, b) => a[1].at - b[1].at)[0];
      if (!next || next[1].at > end) break;
      this.timers.delete(next[0]);
      this.time = Math.max(this.time, next[1].at);
      next[1].callback();
    }
    this.time = end;
  }

  /** Jumps time forward without firing anything, like a throttled tab. */
  sleep(ms: number): void {
    this.time += ms;
  }

  runAll(): void {
    while (this.pending > 0) this.advance(60_000);
  }
}

const TEXT =
  'One two three, four five. Six seven eight nine ten.\n\n' +
  'Eleven twelve thirteen. Fourteen fifteen sixteen seventeen.';

function setup(wpm = 300) {
  const clock = new FakeClock();
  const plan = buildReadingPlan(contentFromText(TEXT));
  const playback = new SpeedReaderPlayback(plan, { wpm, clock });
  const shown: number[] = [];
  const finish = { at: Number.NaN };
  playback.subscribe((state) => {
    if (state.status === 'finished') finish.at = clock.now();
    if (state.status === 'playing' && shown[shown.length - 1] !== state.index) {
      shown.push(state.index);
    }
  });
  return { clock, plan, playback, shown, finish };
}

const everyIndex = (count: number) => Array.from({ length: count }, (_, index) => index);

describe('Speedreader playback', () => {
  it('does not start until asked', () => {
    const { clock, playback } = setup();
    expect(playback.state.status).toBe('ready');
    expect(clock.pending).toBe(0);
  });

  it('shows every token once, in order, in exactly the planned time', () => {
    const { clock, plan, playback, shown, finish } = setup();
    playback.play();
    clock.runAll();

    expect(shown).toEqual(everyIndex(plan.tokens.length));
    expect(playback.state.status).toBe('finished');
    expect(finish.at).toBeCloseTo(planDurationMs(plan, 300), 6);
    expect(clock.pending).toBe(0);
  });

  it('does not drift when every timer fires a little late', () => {
    const { clock, plan, playback, finish } = setup();
    clock.lateBy = 4;
    playback.play();
    clock.runAll();
    // Only the final timer's lateness remains; earlier lateness is absorbed.
    expect(finish.at - planDurationMs(plan, 300)).toBeLessThanOrEqual(4.000001);
  });

  it('never skips or bursts after the page was throttled', () => {
    const { clock, plan, playback, shown } = setup();
    playback.play();
    clock.advance(1);
    clock.sleep(10_000);
    clock.advance(0);

    expect(shown).toEqual([0, 1]);
    clock.runAll();
    expect(shown).toEqual(everyIndex(plan.tokens.length));
  });

  it('keeps every word when speed changes mid-play', () => {
    const { clock, plan, playback, shown } = setup(200);
    playback.play();
    clock.advance(700);
    playback.setWpm(900);
    clock.advance(300);
    playback.setWpm(150);
    clock.runAll();

    expect(shown).toEqual(everyIndex(plan.tokens.length));
    expect(playback.state.wpm).toBe(150);
  });

  it('keeps every word across pause and resume', () => {
    const { clock, plan, playback, shown } = setup();
    playback.play();
    clock.advance(500);
    playback.pause();
    const pausedAt = playback.state.index;
    expect(clock.pending).toBe(0);

    clock.advance(5_000);
    expect(playback.state.index).toBe(pausedAt);
    playback.play();
    clock.runAll();
    expect(shown).toEqual(everyIndex(plan.tokens.length));
  });

  it('rewinds to the sentence start, or the previous sentence when just begun', () => {
    const { plan, playback } = setup();
    const five = plan.tokens.findIndex((token) => token.text === 'five.');
    const seven = plan.tokens.findIndex((token) => token.text === 'seven');

    playback.seek(five);
    playback.rewindSentence();
    expect(plan.tokens[playback.state.index].text).toBe('One');

    playback.seek(seven);
    playback.rewindSentence();
    expect(plan.tokens[playback.state.index].text).toBe('One');
  });

  it('moves forward to the next sentence, and stays put in the last one', () => {
    const { plan, playback } = setup();
    const two = plan.tokens.findIndex((token) => token.text === 'two');
    const fifteen = plan.tokens.findIndex((token) => token.text === 'fifteen');

    playback.seek(two);
    playback.forwardSentence();
    expect(plan.tokens[playback.state.index].text).toBe('Six');

    playback.seek(fifteen);
    playback.forwardSentence();
    expect(playback.state.index).toBe(fifteen);
  });

  it('scrubs by share of reading time and reports progress', () => {
    const { plan, playback } = setup();
    playback.seekProgress(0);
    expect(playback.progress).toBe(0);
    playback.seekProgress(1);
    expect(playback.state.index).toBe(plan.tokens.length - 1);
    playback.seekProgress(0.5);
    expect(playback.progress).toBeGreaterThan(0.35);
    expect(playback.progress).toBeLessThanOrEqual(0.5);
    expect(playback.remainingMs).toBeCloseTo(
      planDurationMs(plan, 300) * (1 - playback.progress),
      6,
    );
  });

  it('moves between sections', () => {
    const clock = new FakeClock();
    const plan = buildReadingPlan({
      sections: [
        {
          id: 'a',
          heading: 'Alpha',
          blocks: [{ id: 'a1', kind: 'paragraph', text: 'First part.' }],
        },
        {
          id: 'b',
          heading: 'Beta',
          blocks: [{ id: 'b1', kind: 'paragraph', text: 'Second part.' }],
        },
      ],
    });
    const playback = new SpeedReaderPlayback(plan, { clock });

    playback.nextSection();
    expect(plan.tokens[playback.state.index].text).toBe('Beta');
    playback.seek(playback.state.index + 1);
    playback.previousSection();
    expect(plan.tokens[playback.state.index].text).toBe('Beta');
    playback.previousSection();
    expect(playback.state.index).toBe(0);
  });

  it('restarts from the top after finishing', () => {
    const { clock, playback } = setup();
    playback.play();
    clock.runAll();
    playback.play();
    expect(playback.state).toMatchObject({ index: 0, status: 'playing' });
  });

  it('clamps speed to the supported range', () => {
    expect(clampWpm(10)).toBe(MIN_WPM);
    expect(clampWpm(5_000)).toBe(MAX_WPM);
    expect(clampWpm(Number.NaN)).toBe(250);
  });

  it('cleans up its timer and listeners on destroy', () => {
    const { clock, playback } = setup();
    const listener = vi.fn();
    playback.subscribe(listener);
    playback.play();
    listener.mockClear();

    playback.destroy();
    playback.destroy();
    playback.play();
    expect(clock.pending).toBe(0);
    clock.advance(10_000);
    expect(listener).not.toHaveBeenCalled();
  });

  it('keeps separate instances independent', () => {
    const clock = new FakeClock();
    const plan = buildReadingPlan(contentFromText(TEXT));
    const first = new SpeedReaderPlayback(plan, { clock });
    const second = new SpeedReaderPlayback(plan, { clock, wpm: 600 });

    first.play();
    clock.advance(1_000);
    expect(second.state).toMatchObject({ index: 0, status: 'ready', wpm: 600 });
    first.destroy();
    expect(clock.pending).toBe(0);
  });
});

describe('Speedreader demonstration', () => {
  it('plays every token in the published sequence at the scheduled rate and preserves pause time', () => {
    const plan = buildReadingPlan(contentFromText(demo.narrative));
    expect(plan.tokens).toHaveLength(94);
    const timeline = buildDemoTimeline(plan.tokens.length, 9_000, 250, 1_000)!;
    expect(timeline[18]).toBeLessThan(3_000);
    expect(timeline[19]).toBeGreaterThan(3_000);
    expect(timeline[50]).toBeCloseTo(6_000);
    expect(buildDemoTimeline(93, 9_000, 250, 1_000)).toBeNull();

    const clock = new FakeClock();
    const playback = new SpeedReaderPlayback(plan, { clock, timeline });
    const seen = new Set<number>();
    playback.subscribe(({ index, status }) => {
      if (status === 'playing') seen.add(index);
    });
    playback.play();
    clock.advance(3_000);
    expect(playback.elapsedMs).toBeCloseTo(3_000);
    playback.pause();
    clock.advance(10_000);
    expect(playback.elapsedMs).toBeCloseTo(3_000);
    expect(clock.pending).toBe(0);
    playback.play();
    clock.advance(3_001);
    expect(playback.state.index).toBe(50);
    clock.advance(2_999);
    expect(playback.state.status).toBe('finished');
    expect(playback.elapsedMs).toBe(9_000);
    expect([...seen]).toEqual(everyIndex(94));
  });
});
