import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { PublicTrack } from '../../services/public-track';
import type { BriefSurface } from '../../services/public-analytics';
import { Component, computed, ElementRef, input, output, viewChild } from '@angular/core';
import { Icon } from '../../components/icon/icon';
import { downloadIcon } from '../../components/icon/icons/download';
import { linkIcon } from '../../components/icon/icons/link';
import { loaderCircleIcon } from '../../components/icon/icons/loader-circle';
import { rotateCcwIcon } from '../../components/icon/icons/rotate-ccw';

export interface EvaluationStrength {
  text: string;
  why: string | null;
  evidence: { id: string; label: string; href: string }[];
}

export interface EvaluationCard {
  verdict: string;
  met: number;
  checked?: number;
  strengths: EvaluationStrength[];
  learnerNote: string;
  clarification?: string;
  jobTitle?: string;
  company?: string;
}

@Component({
  selector: 'app-hiring-brief',
  imports: [Icon, NgTemplateOutlet, RouterLink, PublicTrack],
  templateUrl: './hiring-brief.html',
  styleUrl: './hiring-brief.scss',
})
export class HiringBrief {
  /** Icons for this view's buttons (SCRUM-366). */
  protected readonly icons = {
    download: downloadIcon,
    loader: loaderCircleIcon,
    copyLink: linkIcon,
    restart: rotateCcwIcon,
  };
  readonly card = input.required<EvaluationCard>();
  readonly sampleDate = input<string>();
  readonly verdictLevel = input<2 | 3>(2);
  readonly canDownload = input(false);
  readonly tailoring = input(false);
  readonly resumeStatus = input('');
  readonly resumeFailed = input(false);
  readonly canRestart = input(false);
  readonly canShare = input(false);
  readonly sharePending = input(false);
  readonly shareUrl = input('');
  readonly share = output<void>();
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
  readonly email = computed(() => {
    const subject = encodeURIComponent(this.role() || 'Your role');
    const body = this.shareUrl() ? '&body=' + encodeURIComponent(this.shareUrl()) : '';
    return 'mailto:djamespoer@djamespoer.com?subject=' + subject + body;
  });

  verdictElement(): HTMLElement | undefined {
    return this.verdict()?.nativeElement;
  }
}
