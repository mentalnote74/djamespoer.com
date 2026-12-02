// Rigby's cookie blues, built only from his painted sprites. He eats the cookie,
// swells into blue Rigby, the wayfarers snap on, and he breakdances around the
// page until the visitor scrolls. Then he deflates back to orange.

// Greeting sprite box is 128px. The introduction pose is transform: scale(1.4)
// at both desktop and mobile (mobile only changes the temporary kiss zoom).
export const GREETING_SPRITE = 128;
export const GREETING_INTRO_SCALE = 1.4;
export const DANCE_DISPLAY = GREETING_SPRITE * GREETING_INTRO_SCALE;
/** How much bigger blue Rigby is than orange Rigby. */
export const HULK_SCALE = 1.4;
export const REDUCED_HOLD = 1600;
export const SPRITE_CELL = 64;

export type DanceSheet = 'behaviors' | 'tricks';
export const SHEETS: Record<DanceSheet, { readonly url: string; readonly rows: number }> = {
  behaviors: { url: '/assets/rigby/behaviors.webp', rows: 2 },
  tricks: { url: '/assets/rigby/tricks-v1.webp', rows: 4 },
};
export const SHEET_COLS = 4;
export const BLUES_URL = '/assets/rigby/cookie-blues-v2.webp';

// Painted bounds per 64px cell (x0, y0, x1, y1). Same values as _rigby-frames.scss.
export const BOUNDS: Record<DanceSheet, readonly (readonly [number, number, number, number])[]> = {
  behaviors: [
    [2, 16, 63, 61],
    [1, 21, 64, 61],
    [2, 16, 64, 61],
    [0, 21, 62, 61],
    [2, 16, 64, 53],
    [1, 25, 64, 53],
    [9, 11, 60, 55],
    [7, 11, 58, 55],
  ],
  tricks: [
    [6, 15, 60, 60],
    [4, 13, 58, 60],
    [5, 14, 60, 60],
    [9, 9, 52, 60],
    [7, 1, 53, 61],
    [1, 27, 61, 61],
    [2, 27, 63, 61],
    [3, 31, 60, 62],
    [5, 16, 60, 55],
    [4, 12, 61, 54],
    [6, 17, 63, 55],
    [4, 7, 60, 54],
    [6, 4, 61, 48],
    [4, 1, 58, 39],
    [2, 8, 62, 50],
    [4, 14, 61, 54],
  ],
};

/**
 * Cells of cookie-blues-v2.webp (4x4, reading order), built by
 * scripts/rigby/build-cookie-blues.mjs. The first three are plain blue for the
 * swell and deflate; the rest wear wayfarers.
 */
export const BLUES_CELLS = [
  'behaviors:2',
  'behaviors:3',
  'behaviors:4',
  'behaviors:6',
  'tricks:3',
  'tricks:4',
  'tricks:5',
  'tricks:6',
  'tricks:7',
  'tricks:8',
  'tricks:10',
  'tricks:11',
  'tricks:12',
  'tricks:13',
  'tricks:14',
  'tricks:15',
] as const;

/** Viewport position as fractions of the free width and height; null is where he was fed. */
export type DanceSpot = readonly [number, number] | null;
export type DanceSay = 'nom' | 'cheer' | null;
export interface DanceStep {
  readonly ms: number;
  readonly move: string;
  readonly sheet: DanceSheet;
  readonly frame: number;
  /** 0 is orange Rigby at his normal size, 1 is blue Rigby at HULK_SCALE. */
  readonly blue: number;
  readonly rotate: number;
  readonly flip: 1 | -1;
  /** Horizontal squash for the headspin turn. */
  readonly squash: number;
  readonly dx: number;
  readonly dy: number;
  readonly say: DanceSay;
  /** Travel: lerp from `from` to `to` by `along`. */
  readonly from: DanceSpot;
  readonly to: DanceSpot;
  readonly along: number;
  readonly hop: boolean;
}
export interface DanceRoutine {
  readonly intro: readonly DanceStep[];
  readonly loop: readonly DanceStep[];
  readonly outro: readonly DanceStep[];
}

export interface DanceReward {
  readonly id: string;
  readonly flavor: number;
  readonly token: number;
}
export interface DanceRequest {
  readonly token: number;
  readonly flavor: number;
  readonly id: string;
}

/** The move a cookie flavor stretches. */
export const SIGNATURE_MOVES = ['Backspin', 'Headspin', 'Windmill', 'Freeze'] as const;
export function signatureMove(flavor: number): string {
  return SIGNATURE_MOVES[Math.abs(flavor) % SIGNATURE_MOVES.length];
}

export const DANCE_SPOTS = [
  [0.12, 0.55],
  [0.72, 0.18],
  [0.3, 0.08],
  [0.78, 0.72],
  [0.15, 0.86],
] as const;

export function danceRoutine(flavor: number): DanceRoutine {
  const signature = signatureMove(flavor);
  const steps: DanceStep[] = [];
  let at: DanceSpot = null;
  const add = (
    ms: number,
    move: string,
    sheet: DanceSheet,
    frame: number,
    blue: number,
    pose: Partial<Pick<DanceStep, 'rotate' | 'flip' | 'squash' | 'dx' | 'dy' | 'say'>> = {},
  ) =>
    steps.push({
      ms: Math.round(ms * (move === signature ? 1.5 : 1)),
      move,
      sheet,
      frame,
      blue,
      rotate: pose.rotate ?? 0,
      flip: pose.flip ?? 1,
      squash: pose.squash ?? 1,
      dx: pose.dx ?? 0,
      dy: pose.dy ?? 0,
      say: pose.say ?? null,
      from: at,
      to: at,
      along: 0,
      hop: false,
    });
  // Leap in an arc through his six jump frames.
  const leap = (to: DanceSpot) => {
    const from = at;
    for (let k = 1; k <= 6; k++) {
      steps.push({
        ms: 75,
        move: 'Leap',
        sheet: 'tricks',
        frame: 9 + k,
        blue: 1,
        rotate: 0,
        flip: 1,
        squash: 1,
        dx: 0,
        dy: -Math.round(Math.sin((Math.PI * k) / 6) * 70),
        say: null,
        from,
        to,
        along: k / 6,
        hop: true,
      });
    }
    at = to;
  };
  const toprock = (count: number) => {
    for (let i = 0; i < count; i++) {
      add(170, 'Toprock', 'tricks', 3, 1, { rotate: -6, dx: -10 });
      add(170, 'Toprock', 'tricks', 4, 1, { rotate: 6, flip: -1, dx: 10, dy: -6 });
    }
  };

  for (let i = 0; i < 6; i++) add(115, 'Eat', 'behaviors', 6 + (i % 2), 0, { say: 'nom' });
  for (const blue of [0.25, 0.5, 0.75, 1]) {
    add(110, 'Swell', 'behaviors', 2, blue, { dy: -6, say: 'cheer' });
    add(110, 'Swell', 'behaviors', 3, blue, { say: 'cheer' });
  }
  add(500, 'Wayfarers', 'behaviors', 6, 1);
  leap(DANCE_SPOTS[0]);
  const intro = steps.splice(0);

  toprock(4);
  leap(DANCE_SPOTS[1]);
  add(150, 'Drop', 'tricks', 5, 1);
  [5, 7, 8, 7, 5, 7, 8, 7].forEach((frame, i) =>
    add(90, 'Six-step', 'tricks', frame, 1, { rotate: i * 90 }),
  );
  for (let i = 0; i < 20; i++) add(55, 'Backspin', 'tricks', 6, 1, { rotate: i * 45 });
  add(300, 'Backspin', 'tricks', 6, 1);
  leap(DANCE_SPOTS[2]);
  const turn = [1, 0.6, -0.6, -1, -0.6, 0.6];
  for (let i = 0; i < 30; i++) {
    add(55, 'Headspin', 'tricks', 4, 1, { rotate: 180, squash: turn[i % 6], dy: -30 });
  }
  add(650, 'Freeze', 'tricks', 12, 1, { rotate: -70, dy: -24 });
  leap(DANCE_SPOTS[3]);
  for (let i = 0; i < 24; i++) {
    add(55, 'Windmill', 'tricks', i % 2 ? 7 : 6, 1, {
      rotate: i * 45,
      dx: Math.round(Math.sin((i / 24) * Math.PI * 4) * 10),
    });
  }
  add(750, 'Airchair', 'tricks', 13, 1, { rotate: 80, dy: -10 });
  leap(DANCE_SPOTS[4]);
  toprock(3);
  for (let i = 0; i < 4; i++) add(220, 'Cool', 'behaviors', 6, 1, { dy: i % 2 ? -6 : 0 });
  leap(DANCE_SPOTS[0]);
  const loop = steps.splice(0);

  for (const blue of [0.75, 0.5, 0.25, 0]) add(130, 'Deflate', 'behaviors', 4, blue);
  add(700, 'Rigby', 'tricks', 0, 0);
  const outro = steps.splice(0);
  return { intro, loop, outro };
}

/** Reduced motion: blue Rigby in his wayfarers, still, then done. */
export const STILL_STEP: DanceStep = {
  ms: REDUCED_HOLD,
  move: 'Cool',
  sheet: 'behaviors',
  frame: 6,
  blue: 1,
  rotate: 0,
  flip: 1,
  squash: 1,
  dx: 0,
  dy: 0,
  say: null,
  from: null,
  to: null,
  along: 0,
  hop: false,
};

/** Cell of the blue sheet for a step, or -1 when that frame is never blue. */
export function bluesCell(step: Pick<DanceStep, 'sheet' | 'frame'>): number {
  return (BLUES_CELLS as readonly string[]).indexOf(`${step.sheet}:${step.frame}`);
}

export function danceEnvelope(): number {
  return DANCE_DISPLAY;
}
