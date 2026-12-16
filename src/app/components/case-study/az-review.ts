import { afterNextRender, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { AuthApi } from '../../features/auth/auth-api';
import { pollDefinitions, pollReviewPath, type PollCount, type PollReport } from '../../content/polls';
import { Icon } from '../icon/icon';
import { chevronDownIcon } from '../icon/icons/chevron-down';

interface QuestionResults {
  title: string;
  question: string;
  page: string;
  placement: string;
  revision: string;
  exposures: number;
  answers: { label: string; count: number }[];
}

function groupRows(rows: PollCount[]): QuestionResults[] {
  const groups = new Map<string, QuestionResults>();
  for (const row of rows) {
    const definition = pollDefinitions[row.poll]?.[row.revision];
    const question = definition?.questions.find(item => item.id === row.question);
    const key = JSON.stringify([row.poll, row.revision, row.page, row.placement, row.question]);
    const group = groups.get(key) ?? {
      title: definition?.title ?? row.poll,
      question: question?.text ?? row.question,
      page: row.page, placement: row.placement, revision: row.revision,
      exposures: 0, answers: [],
    };
    if (row.option === '') group.exposures = row.count;
    else group.answers.push({
      label: question?.answers.find(([id]) => id === row.option)?.[1] ?? row.option,
      count: row.count,
    });
    groups.set(key, group);
  }
  return [...groups.values()];
}

@Component({
  selector: 'app-az-review',
  imports: [DecimalPipe, Icon],
  template: `
    @if (owner()) {
      <details class="disclosure surface-inset" (toggle)="open($event)">
        <summary>
          Poll reports
          <svg [appIcon]="chevron" class="action-icon disclosure-chevron" aria-hidden="true" focusable="false"></svg>
        </summary>
        <div class="disclosure-content">
          <p role="status">{{ message() }}</p>
          @if (report(); as data) {
            <p>{{ data.start }} to {{ data.end }} UTC · First-party poll counts</p>
            @for (group of groups(); track group) {
              <section>
                <h2>{{ group.title }}</h2>
                <p>{{ group.page }} · {{ placementLabel(group.placement) }} · Revision {{ group.revision }}</p>
                <h3>{{ group.question }}</h3>
                <p>{{ group.exposures | number }} exposures</p>
                @if (group.answers.length) {
                  <dl>
                    @for (answer of group.answers; track answer.label) {
                      <div><dt>{{ answer.label }}</dt><dd>{{ answer.count | number }}</dd></div>
                    }
                  </dl>
                } @else {
                  <p>No answers recorded.</p>
                }
              </section>
            } @empty {
              <p>No poll activity recorded in this period.</p>
            }
          }
        </div>
      </details>
    }
  `,
  styles: `
    details { margin-block: 1.5rem; }
    section + section { border-block-start: 1px solid currentColor; margin-block-start: 1rem; padding-block-start: 1rem; }
    h2, h3 { margin-block: 0 .4rem; }
    dl div { display: flex; gap: .75rem; }
    dd { margin-inline-start: auto; }
  `,
})
export class AzReview {
  private readonly auth = inject(AuthApi);
  private readonly destroy = inject(DestroyRef);
  private readonly controller = new AbortController();
  protected readonly chevron = chevronDownIcon;
  protected readonly owner = signal(false);
  protected readonly report = signal<PollReport | null>(null);
  protected readonly message = signal('');
  protected readonly groups = computed(() => groupRows(this.report()?.rows ?? []));
  private loading = false;

  constructor() {
    this.destroy.onDestroy(() => this.controller.abort());
    afterNextRender(async () => {
      const session = await this.auth.session();
      if (!this.destroy.destroyed && session.ok && session.value.user?.role === 'owner') this.owner.set(true);
    });
  }

  protected placementLabel(placement: string): string {
    if (placement === 'early') return 'A · Early';
    if (placement === 'late') return 'Z · Late';
    return placement.replaceAll('-', ' ');
  }

  protected async open(event: Event): Promise<void> {
    if (!(event.currentTarget as HTMLDetailsElement).open || this.loading) return;
    this.loading = true;
    this.message.set('Loading poll reports…');
    try {
      const response = await fetch(pollReviewPath, {
        credentials: 'same-origin',
        signal: this.controller.signal,
      });
      if (response.status === 401 || response.status === 403) {
        this.report.set(null);
        this.owner.set(false);
        return;
      }
      if (!response.ok) throw Error('Reports unavailable');
      this.report.set(await response.json() as PollReport);
      this.message.set('');
    } catch {
      if (!this.destroy.destroyed) {
        this.report.set(null);
        this.message.set('Poll reports are unavailable. Close and reopen this section to try again.');
      }
    } finally {
      this.loading = false;
    }
  }
}
