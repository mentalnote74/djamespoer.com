export function buildDemoTimeline(
  tokenCount: number,
  durationMs: number,
  startWpm: number,
  endWpm: number,
): number[] | null {
  const totalTokens = ((startWpm + endWpm) * durationMs) / 120_000;
  if (tokenCount !== Math.ceil(totalTokens)) return null;
  const slope = (endWpm - startWpm) / durationMs;

  // Invert the integral of the linear WPM ramp at each whole token.
  // The final fractional token receives the remaining time in the window.
  return Array.from({ length: tokenCount + 1 }, (_, index) => {
    if (index === tokenCount) return durationMs;
    const units = index * 60_000;
    return (2 * units) / (startWpm + Math.sqrt(startWpm ** 2 + 2 * slope * units));
  });
}
