import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicTrack } from '../../services/public-track';
import { LISTED_ARTICLES } from '../../content/public-pages';
import { Icon } from '../icon/icon';
import { arrowUpRightIcon } from '../icon/icons/arrow-up-right';
import { ProjectMark } from './project-mark';
import { COMPLETION_METRICS } from '../buildometer/completion-metric';
@Component({
  selector: 'app-project-gallery',
  imports: [Icon, RouterLink, PublicTrack, ProjectMark],
  templateUrl: './project-gallery.html',
  styleUrl: './project-gallery.scss',
})
export class ProjectGallery {
  readonly stacked = input(false);
  readonly heading = input('Featured projects');
  readonly cards = input<readonly string[]>([
    'engineering', 'thingamajob', 'van', 'town', 'agents', 'writing', 'meter', 'a-to-z',
  ]);
  protected readonly icons = {
    arrowUpRight: arrowUpRightIcon,
  };
  readonly articles = LISTED_ARTICLES.slice(0, 3);
  /** Live completion from the generated Buildometer summary; the full gauge lives on /buildometer. */
  readonly completion = COMPLETION_METRICS[0];
}
