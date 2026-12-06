import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { PublicTrack } from '../../services/public-track';
import type { BriefSurface } from '../../services/public-analytics';
import { Component, computed, ElementRef, input, output, viewChild } from '@angular/core';

export interface EvaluationStrength {
  text: string;
  why: string | null;
  evidence: { id: string; label: string; href: string }[];
}

export interface EvaluationCard {
  verdict: string;
  met: number;
  strengths: EvaluationStrength[];
  learnerNote: string;
  clarification?: string;
  jobTitle?: string;
  company?: string;
}

@Component({
  selector: 'app-hiring-brief',
  imports: [NgTemplateOutlet, RouterLink, PublicTrack],
  templateUrl: './hiring-brief.html',
  styleUrl: './hiring-brief.scss',
})
export class HiringBrief {
  readonly card = input.required<EvaluationCard>();
  readonly sampleDate = input<string>();
  readonly verdictLevel = input<2 | 3>(2);
  readonly canDownload = input(false);
  readonly tailoring = input(false);
  readonly resumeStatus = input('');
  readonly resumeFailed = input(false);
  readonly canRestart = input(false);
  /** SCRUM-281: which brief this is, for the contact and résumé events. */
  readonly surface = input<BriefSurface>('widget');
  readonly download = output<void>();
  readonly restart = output<void>();
  private readonly verdict = viewChild<ElementRef<HTMLElement>>('verdict');
  readonly sampleMonth = computed(() => {
    const date = this.sampleDate();
    if (!date) return '';
    return new Intl.DateTimeFormat('en-US', {
      month: 'long',
      year: 'numeric',
      timeZone: 'America/New_York',
    }).format(new Date(date));
  });
  readonly role = computed(() =>
    [this.card().jobTitle?.trim(), this.card().company?.trim()].filter(Boolean).join(' at '),
  );
  readonly email = computed(
    () => 'mailto:djamespoer@djamespoer.com?subject=' + encodeURIComponent(this.role() || 'Your role'),
  );

  verdictElement(): HTMLElement | undefined {
    return this.verdict()?.nativeElement;
  }
}
