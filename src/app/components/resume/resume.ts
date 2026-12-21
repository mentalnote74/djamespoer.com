import { HiddenCookie } from '../../features/cookie-hunt/hidden-cookie';
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RESUME_VERSIONS } from '../../content/resume-versions';
import { PublicTrack } from '../../services/public-track';

@Component({
  selector: 'app-resume',
  imports: [RouterLink, PublicTrack, HiddenCookie],
  templateUrl: './resume.html',
  styleUrl: './resume.scss',
})
export class Resume {
  protected readonly resumes = RESUME_VERSIONS;
  /** Every card, the Thingamajob one included, gets its own evenly spaced accent hue. */
  protected readonly hueStep = 360 / (RESUME_VERSIONS.length + 1);
}
