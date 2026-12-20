import { afterNextRender, Component, computed, DestroyRef, inject, makeStateKey, signal, TransferState } from '@angular/core';
import { RigbyPreferences } from '../../features/cookie-preferences/rigby-preferences';
import { RigbyGuide } from '../../features/cookie-hunt/rigby-guide';
import { HiddenCookie } from '../../features/cookie-hunt/hidden-cookie';
import { Router, RouterOutlet, type ActivatedRouteSnapshot } from '@angular/router';
import { HomePoll } from '../../components/home/home-poll';
import { pagePolls } from '../../content/polls';
import { PageMeCard } from '../../components/me-card/page-me-card';
import { campaignCode } from '../../content/campaign-path';
import { SITE_ORIGIN } from '../../content/public-pages';
import { KeyboardIntent } from '../../services/keyboard-intent';

const RIGBY_STARTUP_DELAY_MS = 20_000;
const INITIAL_LAYOUT = makeStateKey<boolean>('page-independent-layout');

@Component({
  imports: [RouterOutlet, RigbyGuide, HiddenCookie, HomePoll, PageMeCard],
  selector: 'app-page',
  styleUrl: './page.scss',
  templateUrl: './page.html',
})
export class Page {
  private readonly transferState = inject(TransferState);
  readonly independentLayout = signal(this.transferState.get(INITIAL_LAYOUT, false));
  private readonly rigby = inject(RigbyPreferences);
  private readonly destroy = inject(DestroyRef);
  protected readonly keyboard = inject(KeyboardIntent);
  private readonly router = inject(Router);
  /** The homepage code the site's campaign routing is carrying for this visitor. */
  protected readonly campaign = signal<string | undefined>(undefined);
  protected readonly pagePath = signal('/');
  protected readonly pagePoll = computed(() => {
    const path = this.pagePath();
    const assignment = pagePolls[path];
    return assignment ? { ...assignment, path } : null;
  });
  private readonly startupDelayElapsed = signal(false);
  readonly rigbyRequested = computed(
    () =>
      this.rigby.greetingRequest() > 0 ||
      (this.rigby.enabled() &&
        (this.startupDelayElapsed() || this.rigby.controlsRequested())),
  );

  constructor() {
    afterNextRender(() => {
      const timer = window.setTimeout(
        () => this.startupDelayElapsed.set(true),
        RIGBY_STARTUP_DELAY_MS,
      );
      this.destroy.onDestroy(() => window.clearTimeout(timer));
    });
  }

  setRoute(snapshot: ActivatedRouteSnapshot): void {
    const url = this.router.currentNavigation()?.finalUrl?.toString() ?? this.router.url;
    this.campaign.set(campaignCode(new URL(url, SITE_ORIGIN)));
    this.pagePath.set('/' + snapshot.pathFromRoot.flatMap(route => route.url.map(segment => segment.path)).join('/'));
    const independent = snapshot.data['layout'] === 'independent';
    this.independentLayout.set(independent);
    this.transferState.set(INITIAL_LAYOUT, independent);
  }
}
