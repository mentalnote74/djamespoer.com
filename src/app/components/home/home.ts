import { KeyboardIntent } from './../../services/keyboard-intent';
import { HOMEPAGE_SLIDES } from '../../content/portfolio-slides';
import { PortfolioCarousel } from '../portfolio-carousel/portfolio-carousel';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { defaultHomeContent, type HomeContent } from '../../content/home-content';
import { DailyScrumBrief } from '../daily-scrum-brief/daily-scrum-brief';
import { HiddenCookie } from '../../features/cookie-hunt/hidden-cookie';
import { ProjectGallery } from '../project-gallery/project-gallery';
import { HomeBlockExposure } from './home-block-exposure';
import { HomeContentTree } from './home-inline';
import { MeCard } from '../me-card/me-card';
import { Icon } from '../icon/icon';
import { chevronDownIcon } from '../icon/icons/chevron-down';
import { xIcon } from '../icon/icons/x';
import { RigbyPreferences } from '../../features/cookie-preferences/rigby-preferences';
import { CookiePreferencesService } from '../../features/cookie-preferences/cookie-preferences.service';

@Component({
  imports: [
    PortfolioCarousel,
    HomeContentTree,
    MeCard,
    HomeBlockExposure,
    ProjectGallery,
    DailyScrumBrief,
    HiddenCookie,
    Icon,
  ],
  selector: 'app-home',
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  private readonly route = inject(ActivatedRoute);
  private readonly routeData = toSignal(this.route.data, { requireSync: true });
  readonly content = computed<HomeContent>(
    () => this.routeData()['homeCampaign'] ?? defaultHomeContent,
  );
  readonly opening = computed(() => {
    const [first, ...rest] = this.content().body;
    if (typeof first === 'string' || first?.tag !== 'section') return null;
    const [heading, ...children] = first.children;
    if (typeof heading === 'string' || heading?.tag !== 'h2') return null;
    // The heading is rendered before the project gallery, so its continuation
    // is a layout wrapper without its own section heading.
    return {
      heading,
      body: [{ tag: 'div' as const, attrs: { class: first.attrs?.['class'], id: first.attrs?.['id'] }, children }, ...rest],
    };
  });
  readonly view = computed(() => {
    return this.content().viewId ?? 'default';
  });
  readonly keyboard = inject(KeyboardIntent);
  readonly carouselVisible = signal(true);
  toggleCarousel(): void {
    this.carouselVisible.update((visible) => !visible);
  }
  readonly carouselLabel = computed(() =>
    this.carouselVisible() ? 'Hide carousel' : 'Show carousel',
  );
  readonly icons = {
    hide: xIcon,
    show: chevronDownIcon,
  };
  private readonly rigby = inject(RigbyPreferences);
  private readonly cookiePreferences = inject(CookiePreferencesService);
  readonly slides = computed(() =>
    this.content().carouselSlides.flatMap(id => {
      const slide = HOMEPAGE_SLIDES.find(item => item.id === id);
      return slide ? [slide] : [];
    }),
  );

  openRigbyControls(): void {
    if (this.rigby.enabled()) this.rigby.controlsRequested.set(true);
    else this.cookiePreferences.openSettings();
  }
}
