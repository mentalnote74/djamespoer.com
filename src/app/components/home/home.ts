import { KeyboardIntent } from './../../services/keyboard-intent';
import { PORTFOLIO_SLIDES, shufflePortfolioDeck } from '../../content/portfolio-slides';
import { SlideVisual } from '../slide-visual/slide-visual';
import { DailyScrumBrief } from '../daily-scrum-brief/daily-scrum-brief';
import { PublicTrack } from '../../services/public-track';
import { afterNextRender, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NgTemplateOutlet } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { homeContent } from '../../content/home-content';
import { HomeInlineContent } from './home-inline';
import { Icon } from '../icon/icon';
import { briefcaseBusinessIcon } from '../icon/icons/briefcase-business';
import { fileTextIcon } from '../icon/icons/file-text';
import { mailIcon } from '../icon/icons/mail';
import { chevronDownIcon } from '../icon/icons/chevron-down';
import { xIcon } from '../icon/icons/x';
import { Carousel } from '../carousel/carousel';
import { CarouselSlide } from '../carousel/carousel-slide';
import { HiddenCookie } from '../../features/cookie-hunt/hidden-cookie';
import { RigbyPreferences } from '../../features/cookie-preferences/rigby-preferences';
import { CookiePreferencesService } from '../../features/cookie-preferences/cookie-preferences.service';
import { ProjectGallery } from '../project-gallery/project-gallery';

@Component({
  imports: [
    SlideVisual,
    NgTemplateOutlet,
    HomeInlineContent,
    Icon,
    DailyScrumBrief,
    PublicTrack,
    RouterLink,
    Carousel,
    CarouselSlide,
    HiddenCookie,
    ProjectGallery,
  ],
  selector: 'app-home',
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.paramMap, { requireSync: true });
  readonly content = computed(() =>
    homeContent(this.params().get('campaignId') ?? this.route.snapshot.data['campaignId']),
  );
  readonly keyboard = inject(KeyboardIntent);
  readonly carouselVisible = signal(true);
  toggleCarousel(): void {
    this.carouselVisible.update((visible) => !visible);
  }
  readonly carouselLabel = computed(() =>
    this.carouselVisible() ? 'Hide carousel' : 'Show carousel',
  );
  readonly icons = {
    work: briefcaseBusinessIcon,
    resume: fileTextIcon,
    contact: mailIcon,
    hide: xIcon,
    show: chevronDownIcon,
  };
  private readonly rigby = inject(RigbyPreferences);
  private readonly cookiePreferences = inject(CookiePreferencesService);
  readonly slides = PORTFOLIO_SLIDES.filter(
    (slide) => !['ips', 'buildometer', 'exl'].includes(slide.id),
  );
  readonly deck = signal(this.slides);
  readonly deckIds = computed(() => this.deck().map((slide) => slide.id));
  openRigbyControls(): void {
    if (this.rigby.enabled()) this.rigby.controlsRequested.set(true);
    else this.cookiePreferences.openSettings();
  }

  constructor() {
    afterNextRender(() => this.deck.set(shufflePortfolioDeck(this.slides)));
  }
}
