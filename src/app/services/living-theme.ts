import {
  livingAnchors,
  livingFrame,
  livingTiming,
  sunriseStreakProgress,
  type LivingAnchor,
  type LivingThemeClock,
} from './living-theme-clock';
export { livingAnchors, livingFrame, livingTiming, livingLocalElapsed } from './living-theme-clock';
export type { LivingAnchor, LivingThemeClock } from './living-theme-clock';

type Palette = Record<string, string>;
const lightingRoles = new Set([
  '--shadow-x',
  '--shadow-y',
  '--shadow-blur',
  '--shadow-spread',
  '--shadow-opacity',
  '--sky-sun-x',
  '--sky-sun-y',
  '--sky-orb-opacity',
  '--sky-star-opacity',
  '--sky-cloud-opacity',
]);
function interpolateLighting(from: string, to: string, progress: number) {
  const a = /^(-?[\d.]+)(px|%)?$/.exec(from),
    b = /^(-?[\d.]+)(px|%)?$/.exec(to);
  if (!a || !b || a[2] !== b[2]) return from;
  return String(Number(a[1]) + (Number(b[1]) - Number(a[1])) * progress) + (a[2] ?? '');
}
function color(value: string): number[] | null {
  const hex = value.trim().match(/^#([\da-f]{3}|[\da-f]{6})$/i)?.[1];
  if (hex)
    return (hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex)
      .match(/../g)!
      .map((v) => parseInt(v, 16));
  const rgb = value.trim().match(/^rgb\(\s*([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)\s*\)$/);
  return rgb ? rgb.slice(1).map(Number) : null;
}
export function interpolatePalette(from: Palette, to: Palette, progress: number): Palette {
  if (progress < 0 || progress > 1 || !Number.isFinite(progress))
    throw new Error('Invalid palette progress');
  return Object.fromEntries(
    Object.entries(from).map(([role, value]) => {
      if (lightingRoles.has(role))
        return [role, interpolateLighting(value, to[role] ?? value, progress)];
      const a = color(value),
        b = color(to[role] ?? '');
      return [
        role,
        a && b ? `rgb(${a.map((v, i) => v + (b[i] - v) * progress).join(', ')})` : value,
      ];
    }),
  );
}

/** Progressive enhancement; native snapshots never clone accessible DOM. */
export function startLivingTheme(
  document: Document,
  timing: { interpolationMs: number; wipeMs: number; atmosphereRatio?: number } = livingTiming,
  clock?: LivingThemeClock,
  initialElapsed = 0,
): () => void {
  livingFrame(0, timing);
  const root = document.documentElement;
  const window = document.defaultView!;
  const original = root.getAttribute('data-theme')!;
  // Read generated scopes synchronously before the browser can paint. No duplicate
  // authored palette or runtime request is needed.
  const palettes = {} as Record<LivingAnchor, Palette>;
  let roles: string[] = [];
  for (const anchor of livingAnchors) {
    root.setAttribute('data-theme', anchor);
    const styles = window.getComputedStyle(root);
    if (!roles.length)
      roles = Array.from(styles).filter(
        (role) =>
          role.startsWith('--') &&
          (color(styles.getPropertyValue(role)) !== null ||
            role === '--disabled-opacity' ||
            lightingRoles.has(role)),
      );
    palettes[anchor] = Object.fromEntries(
      roles.map((role) => [role, styles.getPropertyValue(role).trim()]),
    );
  }
  root.setAttribute('data-theme', original);
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const started = window.performance.now();
  let timer = 0,
    stopped = false,
    transition: ViewTransition | undefined;
  let lastTarget: LivingAnchor | undefined;
  let lastElapsed = -1;
  const refreshMs = clock ? Math.max(16, Math.min(1000, clock.refreshMs ?? 50)) : 1000;
  const clearTokens = () => roles.forEach((role) => root.style.removeProperty(role));
  const applyAnchor = (anchor: LivingAnchor) => {
    clearTokens();
    root.setAttribute('data-theme', anchor);
  };
  const portrait = () => document.querySelector<HTMLElement>('.living-portrait');
  const tick = () => {
    if (stopped) return;
    // Only the local review server injects controls. Public origins cannot seek this clock.
    const demo = ['127.0.0.1', 'localhost'].includes(window.location.hostname)
      ? Number(root.dataset['demoLivingElapsed']) : NaN;
    const elapsed = clock ? clock.elapsed() : Number.isFinite(demo) ? demo : initialElapsed + window.performance.now() - started;
    const frame = livingFrame(elapsed, timing);
    if (transition) return;
    if (clock && elapsed === lastElapsed) {
      timer = window.setTimeout(tick, refreshMs);
      return;
    }
    lastElapsed = elapsed;
    const layers = portrait();
    if (layers) {
      if (motion.matches) layers.removeAttribute('style');
      else {
        const { youth, night, sun } = portraitMix(frame);
        layers.style.setProperty('--youth', String(youth));
        layers.style.setProperty('--night', String(night));
        layers.style.setProperty('--sun', String(sun));
        layers.style.setProperty('--face', 'url("/assets/headshot/younger.webp")');
      }
    }
    if (frame.from === 'rum-runner' && !frame.wipe) {
      if (clock) root.dataset['skyStreakProgress'] = String(sunriseStreakProgress(frame));
      else root.dataset['skySunriseAt'] = String(window.performance.now() + frame.remainingMs);
    } else {
      delete root.dataset['skyStreakProgress'];
      delete root.dataset['skySunriseAt'];
    }
    // The selected cycle begins at dusk, including a controlled exact t=0.
    if (elapsed === 0) {
      applyAnchor(livingAnchors[0]);
      lastTarget = livingAnchors[0];
      timer = window.setTimeout(tick, clock ? refreshMs : 1);
      return;
    }
    if (
      frame.wipe &&
      (lastTarget === frame.from || lastTarget === undefined) &&
      !motion.matches &&
      !document.hidden &&
      document.startViewTransition
    ) {
      // Freeze at the exact compliant endpoint before capturing the outgoing scene.
      applyAnchor(frame.from);
      lastTarget = frame.to;
      root.dataset['themeWipe'] = frame.wipe;
      root.style.setProperty('--theme-wipe-duration', `${timing.wipeMs}ms`);
      try {
        transition = document.startViewTransition(() => {
          if (!stopped) applyAnchor(frame.to);
        });
      } catch {
        // Snapshot capture is optional; the compliant endpoint is not.
        delete root.dataset['themeWipe'];
        root.style.removeProperty('--theme-wipe-duration');
        applyAnchor(frame.to);
        timer = window.setTimeout(tick, Math.min(refreshMs, frame.remainingMs));
        return;
      }
      void transition.ready.catch(() => {});
      void transition.finished
        .catch(() => {})
        .finally(() => {
          transition = undefined;
          if (stopped) return;
          delete root.dataset['themeWipe'];
          root.style.removeProperty('--theme-wipe-duration');
          tick();
        });
      return;
    }
    lastTarget = frame.to;
    if (frame.wipe) applyAnchor(frame.to);
    else {
      applyAnchor(frame.from);
      if (!motion.matches)
        for (const [role, value] of Object.entries(
          interpolatePalette(palettes[frame.from], palettes[frame.to], frame.progress),
        ))
          root.style.setProperty(role, value);
    }
    timer = window.setTimeout(tick, Math.min(refreshMs, frame.remainingMs));
  };
  const changedMotion = () => {
    lastElapsed = -1;
    window.clearTimeout(timer);
    transition?.skipTransition();
    if (!transition) tick();
  };
  motion.addEventListener('change', changedMotion);
  tick();
  return () => {
    stopped = true;
    portrait()?.removeAttribute('style');
    window.clearTimeout(timer);
    transition?.skipTransition();
    motion.removeEventListener('change', changedMotion);
    clearTokens();
    delete root.dataset['skyStreakProgress'];
    delete root.dataset['skySunriseAt'];
    delete root.dataset['themeWipe'];
    root.style.removeProperty('--theme-wipe-duration');
  };
}

export function portraitMix(frame: ReturnType<typeof livingFrame>) {
  const phase = livingAnchors.indexOf(frame.from);
  // Hold age across the two short wipes. Only light changes at those boundaries.
  const youth = [0, 0, 1, 1, 0.79, 0.52, 0.22, 0];
  const night = [0, 0.42, 1, 0, 0.32, 0.06, 0.21, 0];
  const sun = [0.8, 0, 0, 1, 0.25, 0.05, 0.5, 0.8];
  const mix = (values: number[]) =>
    values[phase] + (values[phase + 1] - values[phase]) * frame.progress;
  return { youth: mix(youth), night: mix(night), sun: mix(sun) };
}
