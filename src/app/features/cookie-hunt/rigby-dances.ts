import { COOKIE_FLAVORS } from './cookie-trail';

// Greeting sprite box is 128px. The introduction pose is transform: scale(1.4)
// at both desktop and mobile (mobile only changes the temporary kiss zoom).
export const GREETING_SPRITE = 128;
export const GREETING_INTRO_SCALE = 1.4;
export const DANCE_DISPLAY = GREETING_SPRITE * GREETING_INTRO_SCALE;
export const DANCE_CELL = 384;
export const DANCE_DURATION = 6400;
export const REDUCED_HOLD = 1600;
export const STILL_POSE = 4;
export const FRAME_COUNT = 16;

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
export interface DanceBeat {
  readonly pose: number;
  readonly at: number;
}

export const FLAVOR_INKS = [
  '#c4783a',
  '#e0b070',
  '#d4a054',
  '#f0d8c8',
  '#a67c52',
  '#f2e2b8',
  '#c45820',
  '#e4d2b0',
  '#6a3018',
  '#a85a28',
  '#e07070',
  '#f0e080',
  '#f0c060',
] as const;

const SIGNATURES = [7, 8, 9, 10] as const;

export function signaturePose(flavor: number): number {
  return SIGNATURES[Math.abs(flavor) % SIGNATURES.length];
}

export function danceBeats(flavor: number): readonly DanceBeat[] {
  const signature = signaturePose(flavor);
  const steps = [
    { pose: 0, hold: 2 },
    { pose: 1, hold: 2 },
    { pose: 2, hold: 2 },
    { pose: 3, hold: 2 },
    { pose: 4, hold: 3 },
    { pose: 5, hold: 2 },
    { pose: 13, hold: 2 },
    { pose: 6, hold: 2 },
    { pose: 7, hold: signature === 7 ? 4 : 2 },
    { pose: 8, hold: signature === 8 ? 4 : 2 },
    { pose: 9, hold: signature === 9 ? 4 : 2 },
    { pose: 10, hold: signature === 10 ? 4 : 2 },
    { pose: 11, hold: 2 },
    { pose: 12, hold: 3 },
    { pose: 14, hold: 2 },
    { pose: 15, hold: 2 },
  ];
  const total = steps.reduce((sum, step) => sum + step.hold, 0);
  let cursor = 0;
  return steps.map((step) => {
    const at = cursor / total;
    cursor += step.hold;
    return { pose: step.pose, at };
  });
}

export function danceEnvelope(): number {
  return DANCE_DISPLAY;
}

export const NOM_POSES = new Set([0, 1, 10, 11]);
export const CHEER_POSES = new Set([9, 12]);

export const BLUES_FLAVORS = COOKIE_FLAVORS;
