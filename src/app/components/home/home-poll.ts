import { DOCUMENT } from '@angular/common';
import { afterNextRender, Component, DestroyRef, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { Icon } from '../icon/icon';
import { arrowRightIcon } from '../icon/icons/arrow-right';
import { PublicAnalytics } from '../../services/public-analytics';
import { roleDimensions } from '../../content/campaign-path';

const feedbackQuestions = [
  {
    id: 'helpfulness',
    text: 'How well did this page help you find what you came for?',
    answers: [
      ['found', 'I found what I needed'],
      ['some', 'I found some of what I needed'],
      ['missing', 'I couldn’t find what I needed'],
      ['browsing', 'I was just browsing'],
    ],
  },
  {
    id: 'audience',
    text: 'What brought you to djp.c today?',
    answers: [
      ['recruiter', 'Recruiter or talent acquisition'],
      ['hiring', 'Hiring manager or hiring team'],
      ['tech', 'Fellow tech professional'],
      ['friend', 'Friend of James'],
      ['family', 'James’s family'],
      ['project', 'Article, demo, or project visitor'],
      ['other', 'Something else'],
      ['undisclosed', 'Prefer not to say'],
    ],
  },
] as const;

const delightQuestions = [
  {
    id: 'delight-overuse',
    text: 'Do you agree that “delight” is overused?',
    answers: [['yes', 'Yes'], ['no', 'No'], ['somewhat', 'Somewhat']],
  },
  {
    id: 'emoji-taste',
    text: 'Do you think it is in poor taste to use a barfy face emoji on a professional portfolio being viewed by other UX professionals?',
    answers: [['poor-taste', 'Poor Taste'], ['neutral', 'Neutral'], ['totally-appropriate', 'Totally Appropriate']],
  },
] as const;

@Component({
  selector: 'app-home-poll',
  imports: [Icon],
  template: `
    <section class="home-poll home-callout" [attr.aria-labelledby]="headingId">
      @if (questions[step()]; as question) {
        <h3 [id]="headingId" #heading tabindex="-1">
          {{ step() === 1 ? 'Last question' : question.text }}
        </h3>
        @if (step() === 1) {
          <p [id]="questionId">{{ question.text }}</p>
        }
        <div class="campaign-actions" role="group"
             [attr.aria-labelledby]="step() === 1 ? questionId : headingId">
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
  readonly view = input.required<string>();
  readonly name = input<'homepage-feedback' | 'delight-feedback'>('homepage-feedback');

  protected get questions() {
    return this.name() === 'delight-feedback' ? delightQuestions : feedbackQuestions;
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

  constructor() {
    afterNextRender(() => {
      const observer = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        this.analytics.track('homepage_poll_exposure', this.context());
        observer.disconnect();
      });
      observer.observe(this.host.nativeElement);
      this.destroy.onDestroy(() => observer.disconnect());
    });
  }

  protected answerQuestion(questionId: string, answer: string): void {
    const question = this.questions[this.step()];
    if (question?.id !== questionId || !question.answers.some(([id]) => id === answer)) return;
    this.analytics.track('homepage_poll_answer', {
      ...this.context(), question_id: question.id, answer_id: answer,
    });
    this.step.update((step) => step + 1);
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
