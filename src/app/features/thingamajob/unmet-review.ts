import { Component, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Icon } from '../../components/icon/icon';
import { refreshCwIcon } from '../../components/icon/icons/refresh-cw';

// SCRUM-282: James's private review of the qualifications public evaluations didn't find.
// Read-only toward the Library of Truth; a label only queues follow-up work for an agent.
export type ReviewLabel = 'missing_fact' | 'bad_inference';
export interface UnmetRow {
  requirementId: string;
  requirement: string;
  importance: string;
  outcome: string;
  basis: string;
  reasoning: string;
  materialGaps: string[];
  relatedTruths: { truthId: string; statement: string; relation: string }[];
  label: ReviewLabel | null;
}
export interface ReviewedEvaluation {
  attemptId: string;
  evaluatedAt: string;
  jobTitle: string;
  company: string;
  policyVersion: string;
  internal: boolean;
  met: number;
  unmet: UnmetRow[];
}
export interface RequirementGroup {
  requirement: string;
  count: number;
  visitorCount: number;
}
interface Review {
  privateEvaluatorNotes?: { note: string; rule: string }[];
  evaluations: ReviewedEvaluation[];
  groups: RequirementGroup[];
}

const API = '/api/thingamajob/test/unmet-review';
/** Plain-language names for the evaluator's basis codes. */
const BASIS: Record<string, string> = {
  absent_from_complete_record: 'Not in the record',
  related_evidence_only: 'Only related evidence',
  insufficient_evidence: 'Not enough evidence',
  ambiguous_requirement: 'Ambiguous requirement',
  conflicting_evidence: 'Conflicting evidence',
  explicit_incompatibility: 'Explicitly incompatible',
  historical_current_uncertainty: 'Unclear if still current',
};

@Component({
  selector: 'app-unmet-review',
  imports: [Icon, DatePipe],
  templateUrl: './unmet-review.html',
  styleUrl: './unmet-review.scss',
})
export class UnmetReview implements OnInit {
  /** Icons for this view's buttons (SCRUM-366). */
  protected readonly icons = {
    retry: refreshCwIcon,
  };
  private readonly http = inject(HttpClient);
  readonly state = signal<'loading' | 'ready' | 'denied' | 'unavailable'>('loading');
  readonly review = signal<Review>({ evaluations: [], groups: [] });
  readonly labelOptions: readonly { value: ReviewLabel | null; text: string }[] = [
    { value: null, text: 'None' },
    { value: 'missing_fact', text: 'Missing fact' },
    { value: 'bad_inference', text: 'Bad inference' },
  ];
  /** One polite announcement per save; never a stream of updates. */
  readonly announcement = signal('');

  ngOnInit() {
    void this.load();
  }

  async load() {
    this.state.set('loading');
    try {
      this.review.set(await firstValueFrom(this.http.get<Review>(API)));
      this.state.set('ready');
    } catch (error) {
      this.state.set(
        error instanceof HttpErrorResponse && error.status === 403 ? 'denied' : 'unavailable',
      );
    }
  }

  basis(code: string) {
    return BASIS[code] ?? code.replaceAll('_', ' ');
  }

  title(evaluation: ReviewedEvaluation) {
    return [evaluation.jobTitle, evaluation.company].filter(Boolean).join(' at ') || 'Untitled posting';
  }

  /** Groups worth James's attention first: the same miss across more than one evaluation. */
  repeated() {
    return this.review().groups.filter((group) => group.count > 1);
  }

  async setLabel(evaluation: ReviewedEvaluation, row: UnmetRow, label: ReviewLabel | null) {
    const previous = row.label;
    this.updateRow(evaluation.attemptId, row.requirementId, label);
    try {
      await firstValueFrom(
        this.http.post(API + '/labels', {
          attemptId: evaluation.attemptId,
          requirementId: row.requirementId,
          label,
        }),
      );
      this.announcement.set(
        label === null
          ? 'Label cleared.'
          : `Saved as ${label === 'missing_fact' ? 'missing fact' : 'bad inference'}.`,
      );
    } catch {
      this.updateRow(evaluation.attemptId, row.requirementId, previous);
      this.announcement.set('The label was not saved. Try again.');
    }
  }

  private updateRow(attemptId: string, requirementId: string, label: ReviewLabel | null) {
    this.review.update((review) => ({
      ...review,
      evaluations: review.evaluations.map((evaluation) =>
        evaluation.attemptId !== attemptId
          ? evaluation
          : {
              ...evaluation,
              unmet: evaluation.unmet.map((row) =>
                row.requirementId === requirementId ? { ...row, label } : row,
              ),
            },
      ),
    }));
  }
}
