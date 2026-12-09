import { DOCUMENT } from '@angular/common';
import {
  Component, DestroyRef, afterNextRender, computed, effect, inject, input, signal,
} from '@angular/core';
import demo from '../../content/speedreader-demo.json';
import { buildDemoTimeline } from './engine/demo-timing';
import { SpeedReaderPlayback } from './engine/playback';
import { contentFromText } from './engine/readable-content';
import { buildReadingPlan } from './engine/reading-plan';
import { SpeedReaderWord } from './speed-reader-word';

@Component({
  selector: 'app-speed-reader-demo',
  imports: [SpeedReaderWord],
  templateUrl: './speed-reader-demo.html',
  styleUrl: './speed-reader-demo.scss',
})
export class SpeedReaderDemo {
  readonly active = input.required<boolean>();
  readonly inView = input.required<boolean>();
  readonly autoplay = input.required<boolean>();
  readonly motionAllowed = input.required<boolean>();
  readonly requested = input.required<boolean>();
  readonly dialogOpen = input.required<boolean>();

  private readonly document = inject(DOCUMENT);
  private readonly plan = buildReadingPlan(contentFromText(demo.narrative));
  protected readonly demo = demo;
  private readonly firstRate = demo.rates[0];
  private readonly lastRate = demo.rates[demo.rates.length - 1];
  private readonly timeline = buildDemoTimeline(
    this.plan.tokens.length, demo.durationMs, this.firstRate, this.lastRate,
  );
  private readonly playback = this.timeline
    ? new SpeedReaderPlayback(this.plan, { timeline: this.timeline })
    : null;
  private readonly visible = signal(false);
  private readonly elapsed = signal(0);
  private readonly snapshot = signal(this.playback?.state);
  readonly status = computed(() => this.snapshot()?.status);
  protected readonly word = computed(() => {
    const state = this.snapshot();
    return state && state.status !== 'finished' ? this.plan.tokens[state.index] : null;
  });
  protected readonly progress = computed(() => this.elapsed() / demo.durationMs);
  protected readonly rate = computed(() =>
    Math.round(this.firstRate + (this.lastRate - this.firstRate) * this.progress()),
  );
  readonly available = !!this.playback;
  private started = false;
  private manual = false;

  constructor() {
    const destroyRef = inject(DestroyRef);
    const unsubscribe = this.playback?.subscribe((state) => {
      this.snapshot.set(state);
      this.elapsed.set(this.playback?.elapsedMs ?? 0);
    });
    afterNextRender(() => {
      const update = () => this.visible.set(this.document.visibilityState === 'visible');
      update();
      this.document.addEventListener('visibilitychange', update);
      destroyRef.onDestroy(() => this.document.removeEventListener('visibilitychange', update));
    });
    destroyRef.onDestroy(() => {
      unsubscribe?.();
      this.playback?.destroy();
    });

    effect(() => {
      const active = this.active();
      const visible = this.visible();
      const autoplay = this.autoplay();
      const requested = this.requested();
      const dialogOpen = this.dialogOpen();
      if (!active || !this.inView() || !visible || dialogOpen || (!this.motionAllowed() && !requested && !this.manual)) {
        this.playback?.pause();
        if (!active) {
          this.playback?.restart();
          this.started = false;
          this.manual = false;
        }
      } else if (!this.started && (autoplay || requested)) {
        this.started = true;
        this.playback?.play();
      }
    });

    effect((onCleanup) => {
      if (this.status() !== 'playing') return;
      const window = this.document.defaultView;
      if (!window) return;
      let frame: number;
      const draw = () => {
        this.elapsed.set(this.playback?.elapsedMs ?? 0);
        frame = window.requestAnimationFrame(draw);
      };
      frame = window.requestAnimationFrame(draw);
      onCleanup(() => window.cancelAnimationFrame(frame));
    });
  }

  toggle(): void {
    this.manual = true;
    this.started = true;
    if (this.active() && this.inView() && this.visible()) this.playback?.toggle();
  }

  stop(): void {
    if (this.status() !== 'playing' && this.status() !== 'paused') return;
    this.playback?.pause();
    this.playback?.restart();
  }
}
