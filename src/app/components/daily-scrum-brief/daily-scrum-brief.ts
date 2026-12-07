import { Component, computed, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Icon } from '../icon/icon';
import { chevronDownIcon } from '../icon/icons/chevron-down';
import { newspaperIcon } from '../icon/icons/newspaper';
import type { ScrumBrief } from './brief.model';
import { DAILY_SCRUM_BRIEF } from './brief.generated';
@Component({
  imports: [RouterLink, NgTemplateOutlet, Icon],
  selector: 'app-daily-scrum-brief',
  templateUrl: './daily-scrum-brief.html',
  styleUrl: './daily-scrum-brief.scss',
})
export class DailyScrumBrief {
  readonly brief = input<ScrumBrief>(DAILY_SCRUM_BRIEF);
  readonly showJournalLink = input(true);
  readonly headingId = input('executive-scrum-heading');
  /** Home shows the brief collapsed to its headline; the Product Journal shows it open. */
  readonly collapsible = input(false);
  protected readonly chevronDown = chevronDownIcon;
  protected readonly newspaper = newspaperIcon;
  readonly displayDate = computed(() =>
    new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(this.brief().date + 'T12:00:00Z')),
  );
}
