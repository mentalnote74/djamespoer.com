import { Component } from '@angular/core';
import { PublicTrack } from '../../services/public-track';
import { Icon } from '../icon/icon';
import { arrowUpRightIcon } from '../icon/icons/arrow-up-right';

@Component({
  selector: 'app-consulting',
  imports: [PublicTrack, Icon],
  templateUrl: './consulting.html',
  styleUrl: './consulting.scss',
})
export class Consulting {
  readonly arrow = arrowUpRightIcon;
}
