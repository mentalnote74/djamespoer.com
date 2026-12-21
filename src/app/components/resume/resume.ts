import { HiddenCookie } from '../../features/cookie-hunt/hidden-cookie';
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../icon/icon';
import { downloadIcon } from '../icon/icons/download';
import { listChecksIcon } from '../icon/icons/list-checks';
import { RESUME_VERSIONS } from '../../content/resume-versions';
import { PublicTrack } from '../../services/public-track';

@Component({
  selector: 'app-resume',
  imports: [RouterLink, PublicTrack, HiddenCookie, Icon],
  templateUrl: './resume.html',
  styleUrl: './resume.scss',
})
export class Resume {
  protected readonly resumes = RESUME_VERSIONS;
  /** Custom uses the Me card's Thingamajob icon. */
  protected readonly icons = { download: downloadIcon, custom: listChecksIcon };
  /** Every card, the Thingamajob one included, gets its own evenly spaced accent hue. */
  protected readonly hueStep = 360 / (RESUME_VERSIONS.length + 1);
}
