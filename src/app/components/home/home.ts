import { DiscoveryCard } from '../discovery-card/discovery-card';
import { HOME_PROJECTS } from './home-projects';
import { ARTICLES } from '../../content/public-pages';
import { PORTFOLIO_SLIDES, shufflePortfolioDeck } from '../../content/portfolio-slides';
import { SlideVisual } from '../slide-visual/slide-visual';
import { MobileDelivery } from '../../services/mobile-delivery';
import { progressPresentation } from '../buildometer/data/progress';
import { BUILDOMETER_SUMMARY } from '../../generated/buildometer-summary';
import { PublicTrack } from '../../services/public-track';
import { afterNextRender, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Carousel } from '../carousel/carousel';
import { CarouselSlide } from '../carousel/carousel-slide';
import { HiddenCookie } from '../../features/cookie-hunt/hidden-cookie';

@Component({
  imports: [
    DiscoveryCard,
    SlideVisual,
    PublicTrack,
    RouterLink,
    Carousel,
    CarouselSlide,
    HiddenCookie,
  ],
  selector: 'app-home',
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  readonly projectCards = HOME_PROJECTS;
  readonly articleCards = ARTICLES.slice(0, 3).map((article) => ({
    id: 'home-article-' + article.slug,
    category: 'Blognostisphere / essay',
    title: article.title,
    summary: article.dek,
    path: '/blognostisphere/' + article.slug,
    action: 'Read article',
  }));
  readonly progress = progressPresentation(BUILDOMETER_SUMMARY);
  readonly slides = PORTFOLIO_SLIDES.filter(
    (slide) => !['buildometer', 'thingamajob', 'ips', 'exl'].includes(slide.id),
  );
  readonly deck = signal(this.slides);
  readonly deckIds = computed(() => this.deck().map((slide) => slide.id));
  constructor() {
    afterNextRender(() => this.deck.set(shufflePortfolioDeck(this.slides)));
  }
  readonly delivery = inject(MobileDelivery);
}
