import { NgTemplateOutlet } from '@angular/common';
import { Component, input, ViewEncapsulation } from '@angular/core';
import { HomeNode } from '../../content/home-content';
import { PublicTrack } from '../../services/public-track';
import { Icon } from '../icon/icon';
import { arrowRightIcon } from '../icon/icons/arrow-right';
import { fileTextIcon } from '../icon/icons/file-text';
import { mailIcon } from '../icon/icons/mail';

@Component({
  selector: '[appHomeContent]',
  imports: [NgTemplateOutlet, PublicTrack, Icon],
  templateUrl: './home-inline.html',
  styleUrl: './home-view.scss',
  encapsulation: ViewEncapsulation.None,
})
export class HomeContentTree {
  readonly nodes = input.required<readonly HomeNode[]>({ alias: 'appHomeContent' });
  readonly icons = new Map([
    ['arrow', arrowRightIcon],
    ['file', fileTextIcon],
    ['mail', mailIcon],
  ]);
}
