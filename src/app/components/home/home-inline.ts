import { NgTemplateOutlet } from '@angular/common';
import { Component, inject, input, ViewEncapsulation } from '@angular/core';
import { HomeNode } from '../../content/home-content';
import { PublicTrack } from '../../services/public-track';
import { Icon } from '../icon/icon';
import { arrowRightIcon } from '../icon/icons/arrow-right';
import { fileTextIcon } from '../icon/icons/file-text';
import { coffeeIcon } from '../icon/icons/coffee';
import { mailIcon } from '../icon/icons/mail';

import { Router } from '@angular/router';
import { ArticleComments } from '../../features/comments/article-comments';
import { CoffeeDrawerService } from '../../features/coffee/coffee-drawer.service';
import { KeyboardIntent } from '../../services/keyboard-intent';
import { HomeBlockExposure } from './home-block-exposure';
import { HomePoll } from './home-poll';

@Component({
  selector: '[appHomeContent]',
  imports: [NgTemplateOutlet, PublicTrack, Icon, ArticleComments, HomePoll, HomeBlockExposure],
  templateUrl: './home-inline.html',
  styleUrl: './home-view.scss',
  encapsulation: ViewEncapsulation.None,
})
export class HomeContentTree {
  readonly nodes = input.required<readonly HomeNode[]>({ alias: 'appHomeContent' });
  readonly view = input('default');
  readonly keyboard = inject(KeyboardIntent);
  readonly coffeeIcon = coffeeIcon;
  readonly coffee = inject(CoffeeDrawerService);
  private readonly router = inject(Router);

  get pagePath(): string {
    return this.router.url.split(/[?#]/, 1)[0];
  }

  openCoffeeFromLink(event: MouseEvent): void {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    this.coffee.open('page-content');
  }

  readonly icons = new Map([
    ['arrow', arrowRightIcon],
    ['file', fileTextIcon],
    ['mail', mailIcon],
  ]);
}
