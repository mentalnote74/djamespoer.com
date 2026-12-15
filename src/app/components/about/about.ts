import { RouterLink } from '@angular/router';
import { HiddenCookie } from '../../features/cookie-hunt/hidden-cookie';
import { PublicTrack } from '../../services/public-track';
import { Component } from '@angular/core';
import { Icon } from '../icon/icon';
import { accessibilityIcon } from '../icon/icons/accessibility';
import { arrowUpRightIcon } from '../icon/icons/arrow-up-right';
import { briefcaseBusinessIcon } from '../icon/icons/briefcase-business';
import { fileTextIcon } from '../icon/icons/file-text';

@Component({
  imports: [Icon, HiddenCookie, PublicTrack, RouterLink],
  selector: 'app-about',
  templateUrl: './about.html',
  styleUrl: './about.scss',
})
export class About {
  protected readonly icons = {
    accessibility: accessibilityIcon,
    arrowUpRight: arrowUpRightIcon,
    briefcase: briefcaseBusinessIcon,
    fileText: fileTextIcon,
  };
}
