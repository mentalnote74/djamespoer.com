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
} from '@angular/core';
import {
  CHEER_POSES,
  ATLAS_COLS,
  DANCE_DISPLAY,
  DANCE_DURATION,
  DanceRequest,
  FLAVOR_INKS,
  NOM_POSES,
  REDUCED_HOLD,
  STILL_POSE,
  danceBeats,
} from './rigby-dances';

/** Share of the routine the painted Rigby holds at each end. */
const BOOKEND = 0.12;

@Component({
  selector: 'app-rigby-dance',
  templateUrl: './rigby-dance.html',
  styleUrl: './rigby-dance.scss',
  host: {
    'aria-hidden': 'true',
    '[class.still]': 'still()',
    '[style.--cookie-ink]': 'ink()',
    '[style.--cols]': 'cols',
    '[style.--rows]': 'rows',
  },
})
export class RigbyDance {
  readonly cols = 8;
  readonly rows = 4;
  readonly crumbs = [0, 1, 2, 3, 4, 5];
  readonly request = input.required<DanceRequest>();
  readonly still = input(false);
  readonly facing = input(1);
  readonly suspended = input(false);
  readonly finished = output<number>();
  readonly unavailable = output<number>();
  private atlas?: Promise<void>;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly ready = signal(false);
  private animations: Animation[] = [];
  private generation = 0;
  constructor() {
    afterNextRender(() => this.ready.set(true));
    effect((cleanup) => {
      const request = this.request();
      const still = this.still();
      if (!this.ready()) return;
      const generation = ++this.generation;
      this.cancel();
      let canceled = false;
      void (async () => {
        if (!this.atlas) {
          const drawn = this.host.nativeElement.querySelector('img');
          this.atlas = drawn?.decode() ?? Promise.reject(new Error('missing sprite'));
        }
        try {
          await this.atlas;
        } catch {
          if (!canceled) this.unavailable.emit(request.token);
          return;
        }
        if (canceled || generation !== this.generation) return;
        const root = this.host.nativeElement;
        const sheet = root.querySelectorAll<HTMLElement>('.sheet');
        const stage = root.querySelector<HTMLElement>('.window');
        if (!sheet.length || !stage) return;
        const measured = stage.getBoundingClientRect().width || stage.clientWidth;
        const step = measured > 1 ? measured : DANCE_DISPLAY;
        // The painted Rigby opens and closes the routine; the blue poses play in between.
        const beats = still
          ? [
              { pose: STILL_POSE, at: 0 },
              { pose: STILL_POSE, at: 1 },
            ]
          : danceBeats(request.flavor).map((beat) => ({
              pose: beat.pose,
              at: BOOKEND + beat.at * (1 - 2 * BOOKEND),
            }));
        const duration = still ? REDUCED_HOLD : DANCE_DURATION;
        const options: KeyframeAnimationOptions = { duration, fill: 'both' };
        const frames = beats.map((beat) => ({
          transform: `translate(${-(beat.pose % ATLAS_COLS) * step}px, ${-Math.floor(beat.pose / ATLAS_COLS) * step}px)`,
          easing: 'steps(1, end)',
          offset: beat.at,
        }));
        this.animations = [...sheet].map((layer) => layer.animate(frames, options));
        if (!still) {
          const blues = [
            { opacity: 0, offset: 0 },
            { opacity: 0, offset: BOOKEND, easing: 'steps(1, end)' },
            { opacity: 1, offset: BOOKEND },
            { opacity: 1, offset: 1 - BOOKEND, easing: 'steps(1, end)' },
            { opacity: 0, offset: 1 - BOOKEND },
            { opacity: 0, offset: 1 },
          ];
          for (const layer of sheet) this.animations.push(layer.animate(blues, options));
          const bookend = root.querySelector<HTMLElement>('.bookend');
          if (bookend) {
            this.animations.push(
              bookend.animate(
                blues.map((frame) => ({ ...frame, opacity: 1 - frame.opacity })),
                options,
              ),
            );
          }
        }
        stage.classList.add('playing');
        if (!still) {
          const show = (poses: ReadonlySet<number>) =>
            beats.map((beat) => ({
              opacity: poses.has(beat.pose) ? 1 : 0,
              offset: beat.at,
              easing: 'steps(1, end)',
            }));
          const nom = root.querySelector<HTMLElement>('.nom');
          const cheer = root.querySelector<HTMLElement>('.cheer');
          if (nom) this.animations.push(nom.animate(show(NOM_POSES), options));
          if (cheer) this.animations.push(cheer.animate(show(CHEER_POSES), options));
          const slots = [
            [0.22, 0.4],
            [0.4, 0.58],
            [0.58, 0.76],
            [0.76, 0.92],
          ];
          const patterns = [...root.querySelectorAll<HTMLElement>('.pattern')];
          patterns.forEach((pattern, index) => {
            const slot = slots[index];
            if (!slot) return;
            const [start, end] = slot;
            this.animations.push(
              pattern.animate(
                [
                  { opacity: 0, offset: 0 },
                  { opacity: 0, offset: start - 0.02, easing: 'steps(1, end)' },
                  { opacity: 0.92, offset: start },
                  { opacity: 0.92, offset: end - 0.02 },
                  { opacity: 0, offset: end },
                  { opacity: 0, offset: 1 },
                ],
                options,
              ),
            );
          });
          const sheen = root.querySelector<HTMLElement>('.sheen');
          if (sheen) {
            this.animations.push(
              sheen.animate(
                [
                  { opacity: 0, transform: 'translateX(0px)', offset: 0 },
                  { opacity: 0, transform: 'translateX(0px)', offset: 0.18 },
                  { opacity: 1, transform: `translateX(${step * 0.45}px)`, offset: 0.42 },
                  { opacity: 1, transform: `translateX(${step}px)`, offset: 0.68 },
                  { opacity: 0, transform: `translateX(${step * 1.15}px)`, offset: 0.9 },
                  { opacity: 0, offset: 1 },
                ],
                options,
              ),
            );
          }
          for (const [index, spark] of [...root.querySelectorAll<HTMLElement>('.spark')].entries()) {
            const at = 0.28 + index * 0.14;
            this.animations.push(
              spark.animate(
                [
                  { opacity: 0, transform: 'scale(0.4)', offset: 0 },
                  { opacity: 0, transform: 'scale(0.4)', offset: at, easing: 'steps(1, end)' },
                  { opacity: 1, transform: 'scale(1)', offset: at + 0.03 },
                  { opacity: 0, transform: 'scale(1.2)', offset: at + 0.08 },
                  { opacity: 0, offset: 1 },
                ],
                options,
              ),
            );
          }
          for (const [index, crumb] of [
            ...root.querySelectorAll<HTMLElement>('.cookie-crumb'),
          ].entries()) {
            const start = 0.62 + index * 0.03;
            this.animations.push(
              crumb.animate(
                [
                  { opacity: 0, transform: 'translate(0,0)', offset: 0 },
                  { opacity: 0, transform: 'translate(0,0)', offset: start, easing: 'steps(1, end)' },
                  { opacity: 1, transform: 'translate(0,0)', offset: start + 0.02 },
                  {
                    opacity: 0,
                    transform: `translate(${(index % 2 ? 1 : -1) * (18 + index * 6)}px, ${-16 - (index % 3) * 8}px)`,
                    offset: Math.min(0.94, start + 0.16),
                  },
                  { opacity: 0, offset: 1 },
                ],
                options,
              ),
            );
          }
        }
        this.syncPause();
        void Promise.all(this.animations.map((animation) => animation.finished))
          .then(() => {
            if (!canceled && generation === this.generation) this.finished.emit(request.token);
          })
          .catch(() => {
            /* Replaced or dismissed: no stale completion. */
          });
      })();
      cleanup(() => {
        canceled = true;
        this.cancel();
      });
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
  ink(): string {
    return FLAVOR_INKS[this.request().flavor] ?? FLAVOR_INKS[0];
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
