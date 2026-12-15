import { KeyboardIntent } from './../../services/keyboard-intent';
import { PORTFOLIO_SLIDES, shufflePortfolioDeck } from '../../content/portfolio-slides';
import { SlideVisual } from '../slide-visual/slide-visual';
import { DailyScrumBrief } from '../daily-scrum-brief/daily-scrum-brief';
import { PublicTrack } from '../../services/public-track';
import { afterNextRender, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Carousel } from '../carousel/carousel';
import { CarouselSlide } from '../carousel/carousel-slide';
import { HiddenCookie } from '../../features/cookie-hunt/hidden-cookie';
import { RigbyPreferences } from '../../features/cookie-preferences/rigby-preferences';
import { CookiePreferencesService } from '../../features/cookie-preferences/cookie-preferences.service';
import { ProjectGallery } from '../project-gallery/project-gallery';
import { Icon } from '../icon/icon';
import { pawPrintIcon } from '../icon/icons/paw-print';

@Component({
  imports: [
    Icon,
    SlideVisual,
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
  protected readonly icons = { pawPrint: pawPrintIcon };
  readonly keyboard = inject(KeyboardIntent);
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
