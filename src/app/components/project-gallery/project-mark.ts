import { Component, input } from '@angular/core';
import { Icon } from '../icon/icon';
import { userRoundIcon } from '../icon/icons/user-round';
import { briefcaseBusinessIcon } from '../icon/icons/briefcase-business';
import { gitCompareIcon } from '../icon/icons/git-compare';

export type ProjectMarkKind = 'consulting' | 'engineering' | 'thingamajob' | 'van' | 'town' | 'agents' | 'writing' | 'meter' | 'a-to-z' | 'profile';

@Component({
  selector: 'app-project-mark',
  imports: [Icon],
  templateUrl: './project-mark.html',
  styleUrl: './project-mark.scss',
  host: { 'aria-hidden': 'true' },
})
export class ProjectMark {
  readonly kind = input.required<ProjectMarkKind>();
  protected readonly icons = {
    aToZ: gitCompareIcon,
    briefcaseBusiness: briefcaseBusinessIcon,
    profile: userRoundIcon,
  };
}
