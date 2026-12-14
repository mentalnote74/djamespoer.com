import { afterRenderEffect, Component, ElementRef, inject, OnInit, viewChild } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TestSession } from './test-session';
import { Icon } from '../../components/icon/icon';
import { refreshCwIcon } from '../../components/icon/icons/refresh-cw';
import { logInIcon } from '../../components/icon/icons/log-in';

@Component({
  selector: 'app-thingamajob-test',
  imports: [Icon, RouterOutlet],
  templateUrl: './test-host.html',
  styleUrl: './test-host.scss',
  host: { '(window:pageshow)': 'restore($event)' },
})
export class ThingamajobTestHost implements OnInit {
  /** Icons for this view's buttons (SCRUM-366). */
  protected readonly icons = {
    logIn: logInIcon,
    retry: refreshCwIcon,
  };
  readonly session = inject(TestSession);
  readonly recovery = viewChild<ElementRef<HTMLElement>>('recovery');
  constructor() {
    afterRenderEffect(() => {
      if (['denied', 'unavailable'].includes(this.session.state()))
        this.recovery()?.nativeElement.focus();
    });
  }
  ngOnInit() {
    void this.session.check();
  }
  restore(event: PageTransitionEvent) {
    // A browser Back restoration must recheck authority, not revive stale private UI.
    if (event.persisted) void this.session.check();
  }
  get signInUrl() {
    const view = location.hash.startsWith('#/evaluate')
      ? 'evaluate'
      : location.hash.startsWith('#/admin')
        ? 'admin'
        : location.hash.startsWith('#/review')
          ? 'review'
          : 'home';
    return '/api/thingamajob/test/sign-in?view=' + view;
  }
  skip(event: Event) {
    event.preventDefault();
    document.getElementById('main-content')?.focus();
  }
}
