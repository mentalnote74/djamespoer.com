/**
 * Reading-speed limits, in words per minute. A dependency-free module so the
 * page's eager code can show an estimate without loading the engine.
 */
export const MIN_WPM = 100;
export const MAX_WPM = 1000;
export const DEFAULT_WPM = 250;
export const WPM_STEP = 25;

export function clampWpm(wpm: number): number {
  if (!Number.isFinite(wpm)) return DEFAULT_WPM;
  return Math.min(MAX_WPM, Math.max(MIN_WPM, Math.round(wpm)));
}
