import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import {
  BLUES_URL,
  BOUNDS,
  DANCE_DISPLAY,
  DanceRequest,
  DanceSpot,
  DanceStep,
  HULK_SCALE,
  SHEETS,
  SHEET_COLS,
  SPRITE_CELL,
  STILL_STEP,
  bluesCell,
  danceRoutine,
} from './rigby-dances';

type Phase = 'idle' | 'intro' | 'loop' | 'outro';
const LAYERS = ['.orange', '.blue', '.grow', '.spin', '.travel', '.nom', '.cheer'] as const;

/**
 * Plays Rigby's cookie blues: the intro once, the breakdance on repeat, and the
 * deflate when `ending` turns true (the visitor scrolled). Poses step with
 * steps(1, end); only his leaps between spots move smoothly.
 */
@Component({
  selector: 'app-rigby-dance',
  templateUrl: './rigby-dance.html',
  styleUrl: './rigby-dance.scss',
  host: { 'aria-hidden': 'true', '[class.still]': 'still()' },
})
export class RigbyDance {
  readonly request = input.required<DanceRequest>();
  readonly still = input(false);
  readonly facing = input(1);
  readonly suspended = input(false);
  readonly ending = input(false);
  readonly finished = output<number>();
  readonly unavailable = output<number>();
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly ready = signal(false);
  private sprites?: Promise<unknown>;
  private animations: Animation[] = [];
  private phase: Phase = 'idle';
  private generation = 0;
  private origin = { x: 0, y: 0 };

  constructor() {
    afterNextRender(() => this.ready.set(true));
    effect((cleanup) => {
      const request = this.request();
      const still = this.still();
      if (!this.ready()) return;
      const generation = ++this.generation;
      this.cancel();
      this.phase = 'idle';
      void this.start(request, still, generation);
      cleanup(() => this.generation++);
    });
    effect(() => {
      if (this.ending()) untracked(() => this.deflate());
    });
    effect(() => {
      this.suspended();
      this.syncPause();
    });
    inject(DestroyRef).onDestroy(() => {
      this.generation++;
      this.cancel();
    });
  }

  private async start(request: DanceRequest, still: boolean, generation: number): Promise<void> {
    this.sprites ??= Promise.all(
      [SHEETS.behaviors.url, SHEETS.tricks.url, BLUES_URL].map((src) => {
        const image = new Image();
        image.src = src;
        return image.decode();
      }),
    );
    try {
      await this.sprites;
    } catch {
      this.sprites = undefined;
      if (generation === this.generation) this.unavailable.emit(request.token);
      return;
    }
    if (generation !== this.generation) return;
    const rect = this.host.nativeElement.getBoundingClientRect();
    this.origin = { x: rect.left, y: rect.top };
    const facing = untracked(this.facing);
    if (still) {
      this.play([STILL_STEP], 1, facing, null, () => this.finished.emit(request.token));
      return;
    }
    const routine = danceRoutine(request.flavor);
    this.phase = 'intro';
    this.play(routine.intro, 1, facing, null, () => {
      if (generation !== this.generation || this.phase !== 'intro') return;
      this.phase = 'loop';
      this.play(routine.loop, Infinity, this.loopFace(routine.loop), null);
    });
    if (untracked(this.ending)) this.deflate();
  }

  private deflate(): void {
    if (this.phase !== 'intro' && this.phase !== 'loop') return;
    const root = this.host.nativeElement;
    const travel = root.querySelector<HTMLElement>('.travel');
    const spin = root.querySelector<HTMLElement>('.spin');
    const view = root.ownerDocument.defaultView;
    if (!travel || !spin || !view) return;
    const here = view.getComputedStyle(travel).transform;
    const face = new DOMMatrixReadOnly(view.getComputedStyle(spin).transform).a < 0 ? -1 : 1;
    const request = untracked(this.request);
    const generation = this.generation;
    this.phase = 'outro';
    this.play(danceRoutine(request.flavor).outro, 1, face, here, () => {
      if (generation === this.generation) this.finished.emit(request.token);
    });
  }

  /** The way he faces after the loop's last leap, so every repeat starts the same. */
  private loopFace(loop: readonly DanceStep[]): number {
    let face = 1;
    for (const step of loop) if (step.hop) face = this.leapFace(step, face);
    return face;
  }

  private leapFace(step: DanceStep, face: number): number {
    const dx = this.point(step.to).x - this.point(step.from).x;
    return dx ? Math.sign(dx) : face;
  }

  /** A spot as a translate from where he was fed. Spots keep blue Rigby on screen. */
  private point(spot: DanceSpot): { x: number; y: number } {
    if (!spot) return { x: 0, y: 0 };
    const view = this.host.nativeElement.ownerDocument.defaultView;
    const big = DANCE_DISPLAY * HULK_SCALE;
    const width = Math.max(0, (view?.innerWidth ?? big) - big);
    const height = Math.max(0, (view?.innerHeight ?? big) - big * 1.15);
    return {
      x: spot[0] * width + (big - DANCE_DISPLAY) / 2 - this.origin.x,
      y: spot[1] * height + (big - DANCE_DISPLAY) - this.origin.y,
    };
  }

  private play(
    steps: readonly DanceStep[],
    iterations: number,
    startFace: number,
    fixedAt: string | null,
    done?: () => void,
  ): void {
    this.cancel();
    const root = this.host.nativeElement;
    const px = DANCE_DISPLAY;
    const unit = px / SPRITE_CELL;
    const easing = 'steps(1, end)';
    const duration = steps.reduce((sum, step) => sum + step.ms, 0);
    const frames = new Map<string, Keyframe[]>(LAYERS.map((layer) => [layer, []]));
    const push = (layer: string, frame: Keyframe) => frames.get(layer)?.push(frame);
    let face = startFace;
    let elapsed = 0;
    for (const step of steps) {
      const offset = elapsed / duration;
      elapsed += step.ms;
      if (step.hop) face = this.leapFace(step, face);
      const [x0, y0, x1, y1] = BOUNDS[step.sheet][step.frame];
      const clipPath = `inset(${y0 * unit}px ${(SPRITE_CELL - x1) * unit}px ${(SPRITE_CELL - y1) * unit}px ${x0 * unit}px)`;
      const sheet = SHEETS[step.sheet];
      push('.orange', {
        offset,
        easing,
        backgroundImage: `url(${sheet.url})`,
        backgroundSize: `${SHEET_COLS * px}px ${sheet.rows * px}px`,
        backgroundPosition: `${-(step.frame % SHEET_COLS) * px}px ${-Math.floor(step.frame / SHEET_COLS) * px}px`,
        clipPath,
        opacity: 1 - step.blue,
      });
      const cell = bluesCell(step);
      const blueCell = Math.max(0, cell);
      push('.blue', {
        offset,
        easing,
        backgroundImage: `url(${BLUES_URL})`,
        backgroundSize: `${SHEET_COLS * px}px ${SHEET_COLS * px}px`,
        backgroundPosition: `${-(blueCell % SHEET_COLS) * px}px ${-Math.floor(blueCell / SHEET_COLS) * px}px`,
        clipPath,
        opacity: cell < 0 ? 0 : step.blue,
      });
      push('.grow', {
        offset,
        easing,
        transform: `translate(${step.dx}px, ${step.dy}px) scale(${1 + (HULK_SCALE - 1) * step.blue})`,
      });
      push('.spin', {
        offset,
        easing,
        transform: `rotate(${step.rotate}deg) scaleX(${step.flip * face * step.squash})`,
      });
      const from = this.point(step.from);
      const to = this.point(step.to);
      push('.travel', {
        offset,
        easing: step.hop ? 'linear' : easing,
        transform:
          fixedAt ??
          `translate(${from.x + (to.x - from.x) * step.along}px, ${from.y + (to.y - from.y) * step.along}px)`,
      });
      push('.nom', { offset, easing, opacity: step.say === 'nom' ? 1 : 0 });
      push('.cheer', { offset, easing, opacity: step.say === 'cheer' ? 1 : 0 });
    }
    const options: KeyframeAnimationOptions = { duration, iterations, fill: 'both' };
    for (const [selector, keyframes] of frames) {
      const element = root.querySelector<HTMLElement>(selector);
      if (!element || !keyframes.length) continue;
      keyframes.push({ ...keyframes[keyframes.length - 1], offset: 1 });
      this.animations.push(element.animate(keyframes, options));
    }
    root.querySelector('.travel')?.classList.add('playing');
    this.syncPause();
    if (done && iterations !== Infinity) {
      void Promise.all(this.animations.map((animation) => animation.finished))
        .then(done)
        .catch(() => {
          /* Replaced or dismissed: no stale completion. */
        });
    }
  }

  private syncPause(): void {
    for (const animation of this.animations) {
      if (this.suspended()) animation.pause();
      else if (animation.playState === 'paused') animation.play();
    }
  }

  private cancel(): void {
    for (const animation of this.animations) animation.cancel();
    this.animations = [];
  }
}
