import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  signal,
} from '@angular/core';
import experiment from './experiment.json';

interface Milestone {
  timestamp: string;
  evidence: string;
  sourceUrl: string;
}

const milestones: { idea: Milestone; prototype: Milestone | null; production: Milestone | null } =
  experiment.milestones;

const timestamp = (milestone: Milestone) => Date.parse(milestone.timestamp);

export function elapsedLabel(start: number, end: number): string {
  const seconds = Math.max(0, Math.floor((end - start) / 1000));
  const digits = (value: number) => String(value).padStart(2, '0');
  return [
    digits(Math.floor(seconds / 86_400)) + 'd',
    digits(Math.floor(seconds / 3600) % 24) + 'h',
    digits(Math.floor(seconds / 60) % 60) + 'm',
    digits(seconds % 60) + 's',
  ].join(' : ');
}

@Component({
  selector: 'app-speedreader-construction',
  templateUrl: './speedreader-construction.html',
  styleUrl: './speedreader-construction.scss',
})
export class SpeedreaderConstruction {
  private readonly destroy = inject(DestroyRef);
  private readonly inception = timestamp(milestones.idea);
  // Keep server and first client render identical. Hydration then supplies the wall clock.
  private readonly now = signal(this.inception);
  readonly showEvidence = input(false);
  readonly banner = experiment.banner;
  readonly released = milestones.production !== null;
  // A working prototype is live but the finished version is not: the clock keeps running.
  readonly prototypeLive = milestones.prototype !== null && !this.released;
  readonly prototypeElapsed = milestones.prototype
    ? elapsedLabel(this.inception, timestamp(milestones.prototype))
    : null;
  readonly title = this.released
    ? experiment.banner.releasedTitle
    : this.prototypeLive
      ? experiment.banner.prototypeTitle
      : experiment.banner.title;
  readonly message = this.released
    ? experiment.banner.releasedMessage
    : this.prototypeLive
      ? experiment.banner.prototypeMessage
      : experiment.banner.message;
  readonly timeline = this.prototypeLive
    ? experiment.banner.prototypeTimeline
    : experiment.banner.timeline;
  readonly question = this.prototypeLive
    ? experiment.banner.prototypeQuestion
    : experiment.banner.question;
  readonly invitation = this.prototypeLive
    ? experiment.banner.prototypeInvitation
    : experiment.banner.invitation;
  readonly elapsed = computed(() =>
    elapsedLabel(
      this.inception,
      milestones.production ? timestamp(milestones.production) : this.now(),
    ),
  );
  readonly measurements = [
    { label: 'Idea → Working prototype', from: milestones.idea, to: milestones.prototype },
    {
      label: 'Working prototype → Production',
      from: milestones.prototype,
      to: milestones.production,
    },
    { label: 'Idea → Production', from: milestones.idea, to: milestones.production },
  ].map(({ label, from, to }) => ({
    label,
    duration:
      from && to ? elapsedLabel(timestamp(from), timestamp(to)) : 'Awaiting verified milestone',
  }));
  readonly evidence = [
    { label: 'Idea', record: milestones.idea },
    { label: 'Working prototype', record: milestones.prototype },
    { label: 'Production', record: milestones.production },
  ];

  constructor() {
    if (this.released) return;
    afterNextRender(() => {
      const update = () => this.now.set(Date.now());
      update();
      const interval = setInterval(update, 1000);
      this.destroy.onDestroy(() => clearInterval(interval));
    });
  }
}
