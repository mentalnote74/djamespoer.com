import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicTrack } from '../../services/public-track';
import { ARTICLES } from '../../content/public-pages';
import { Icon } from '../icon/icon';
import { arrowUpRightIcon } from '../icon/icons/arrow-up-right';
import { briefcaseBusinessIcon } from '../icon/icons/briefcase-business';
import { COMPLETION_METRICS } from '../buildometer/completion-metric';
@Component({
  selector: 'app-project-gallery',
  imports: [Icon, RouterLink, PublicTrack],
  templateUrl: './project-gallery.html',
  styleUrl: './project-gallery.scss',
})
export class ProjectGallery {
  readonly heading = input("What's happening here?");
  protected readonly icons = {
    arrowUpRight: arrowUpRightIcon,
    briefcaseBusiness: briefcaseBusinessIcon,
  };
  readonly articles = ARTICLES.slice(0, 3);
  /** Live completion from the generated Buildometer summary; the full gauge lives on /buildometer. */
  readonly completion = COMPLETION_METRICS[0];
}
