import { afterNextRender, Component, DestroyRef, ElementRef, inject, input, signal } from '@angular/core';
import { Icon } from '../icon/icon';
import { arrowRightIcon } from '../icon/icons/arrow-right';
import { AzExperiment, type AzAnswer, type AzVersion } from './az-experiment';

@Component({
  selector: 'app-az-poll',
  imports: [Icon],
  template: `
    <section class="home-callout" aria-labelledby="az-poll-heading">
      @if (answered()) {
        <h2 id="az-poll-heading" tabindex="-1">Thanks!</h2>
      } @else {
        <h2 id="az-poll-heading">How clear is what A–Z™ does?</h2>
        <div class="az-poll__options" role="group" aria-labelledby="az-poll-heading">
          @for (option of options; track option.id) {
            <button type="button" (click)="choose(option.id)">
              <svg [appIcon]="arrow" class="action-icon" aria-hidden="true" focusable="false"></svg>
              {{ option.label }}
            </button>
          }
        </div>
      }
    </section>
  `,
  styles: `
    :host { display: block; }
    h2 { margin: 0; }
    .az-poll__options { display: flex; flex-wrap: wrap; gap: 0.75rem; margin-block-start: 0.75rem; }
  `,
})
export class AzPoll {
  readonly version = input.required<AzVersion>();
  protected readonly arrow = arrowRightIcon;
  protected readonly options = [
    { id: 'clear', label: 'Clear' },
    { id: 'somewhat_clear', label: 'Somewhat clear' },
    { id: 'unclear', label: 'Unclear' },
  ] as const;

  private readonly experiment = inject(AzExperiment);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroy = inject(DestroyRef);
  protected readonly answered = signal(this.experiment.hasAnswered());

  constructor() {
    afterNextRender(() => {
      if (this.answered()) return;
      const observer = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        this.experiment.seen(this.version());
        observer.disconnect();
      }, { threshold: 0.5 });
      observer.observe(this.element.nativeElement);
      this.destroy.onDestroy(() => observer.disconnect());
    });
  }

  protected choose(answer: AzAnswer): void {
    this.experiment.seen(this.version());
    this.experiment.respond(this.version(), answer);
    this.answered.set(true);
    this.element.nativeElement.ownerDocument.defaultView?.requestAnimationFrame(() => {
      this.element.nativeElement.querySelector<HTMLElement>('#az-poll-heading')?.focus();
    });
  }
}
