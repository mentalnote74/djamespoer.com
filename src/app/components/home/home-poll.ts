import { DOCUMENT } from '@angular/common';
import { afterNextRender, Component, DestroyRef, ElementRef, inject, Injector, input, signal, viewChild } from '@angular/core';
import { Icon } from '../icon/icon';
import { arrowRightIcon } from '../icon/icons/arrow-right';
import { PublicAnalytics } from '../../services/public-analytics';
import { pollDefinitions } from '../../content/polls';
import { PollTelemetry } from '../../services/poll-telemetry';
import { roleDimensions } from '../../content/campaign-path';

@Component({
  selector: 'app-home-poll',
  imports: [Icon],
  template: `
    <section class="home-poll home-callout" [attr.aria-labelledby]="headingId">
      @if (questions[step()]; as question) {
        <h3 [id]="headingId" #heading tabindex="-1">
          {{ step() > 0 && step() === questions.length - 1 ? 'Last question' : question.text }}
        </h3>
        @if (step() > 0 && step() === questions.length - 1) {
          <p [id]="questionId">{{ question.text }}</p>
        }
        <div class="campaign-actions" role="group"
             [attr.aria-labelledby]="step() > 0 && step() === questions.length - 1 ? questionId : headingId">
          @for (answer of question.answers; track answer[0]) {
            <button type="button" (click)="answerQuestion(question.id, answer[0])">
              <svg [appIcon]="arrow" class="action-icon" aria-hidden="true" focusable="false"></svg>
              {{ answer[1] }}
            </button>
          }
        </div>
      } @else {
        <h3 [id]="headingId" #heading tabindex="-1">Thanks for your feedback.</h3>
      }
    </section>
  `,
  styles: `
    .home-poll {
      display: grid;
      gap: 0.75rem;
    }
    h3, p { margin: 0; }
  `,
})
export class HomePoll {
  readonly view = input('default');
  readonly page = input('/');
  readonly revision = input('1');
  readonly name = input('homepage-feedback');

  protected get questions() {
    return pollDefinitions[this.name()]?.[this.revision()]?.questions ?? [];
  }

  protected get headingId() {
    return this.name() + '-heading';
  }

  protected get questionId() {
    return this.name() + '-question';
  }
  protected readonly arrow = arrowRightIcon;
  protected readonly step = signal(0);
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');
  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroy = inject(DestroyRef);
  private readonly analytics = inject(PublicAnalytics);
  private readonly polls = inject(PollTelemetry);
  private readonly injector = inject(Injector);
  private readonly seen = new Set<string>();
  private observer?: IntersectionObserver;

  constructor() {
    afterNextRender(() => this.watchQuestion());
    this.destroy.onDestroy(() => this.observer?.disconnect());
  }

  private watchQuestion(): void {
    this.observer?.disconnect();
    const question = this.questions[this.step()];
    if (!question || typeof IntersectionObserver !== 'function') return;
    this.observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      this.exposeQuestion(question.id);
      this.observer?.disconnect();
    });
    this.observer.observe(this.host.nativeElement);
  }

  private exposeQuestion(question: string): void {
    if (this.seen.has(question)) return;
    this.seen.add(question);
    this.polls.send(this.pollEvent(question, ''));
    if (this.step() === 0) this.analytics.track('homepage_poll_exposure', this.context());
  }

  private pollEvent(question: string, option: string) {
    return { poll: this.name(), revision: this.revision(), page: this.page(),
      placement: roleDimensions[this.view()] ?? 'default', question, option };
  }

  protected answerQuestion(questionId: string, answer: string): void {
    const question = this.questions[this.step()];
    if (question?.id !== questionId || !question.answers.some(([id]) => id === answer)) return;
    this.exposeQuestion(question.id);
    this.polls.send(this.pollEvent(question.id, answer));
    this.analytics.track('homepage_poll_answer', {
      ...this.context(), question_id: question.id, answer_id: answer,
    });
    this.step.update((step) => step + 1);
    afterNextRender(() => this.watchQuestion(), { injector: this.injector });
    this.document.defaultView?.requestAnimationFrame(() => this.heading()?.nativeElement.focus());
  }

  private context() {
    return {
      location: 'page-content' as const,
      view_id: roleDimensions[this.view()] ?? 'default',
      content_revision: '2026-12-15',
      placement_id: this.name(),
      poll_revision: '1',
    };
  }
}
