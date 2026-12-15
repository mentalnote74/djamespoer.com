import { afterNextRender, Component, computed, input, signal } from '@angular/core';
import { shufflePortfolioDeck, type PortfolioSlideDefinition } from '../../content/portfolio-slides';
import { Carousel } from '../carousel/carousel';
import { CarouselSlide } from '../carousel/carousel-slide';
import { SlideVisual } from '../slide-visual/slide-visual';

@Component({
  selector: 'app-portfolio-carousel',
  imports: [Carousel, CarouselSlide, SlideVisual],
  templateUrl: './portfolio-carousel.html',
  styles: ':host { display: block; min-inline-size: 0; }',
})
export class PortfolioCarousel {
  readonly slides = input.required<readonly PortfolioSlideDefinition[]>();
  readonly label = input('Portfolio Perspectives');
  readonly shuffle = input(false);
  readonly autoRotate = input(true);
  readonly firstSlideAsHero = input(false);
  private readonly browserReady = signal(false);
  protected readonly slideOrder = computed(() => {
    const slides = this.slides();
    return this.shuffle() && this.browserReady()
      ? shufflePortfolioDeck(slides).map(slide => slide.id)
      : [];
  });

  constructor() {
    afterNextRender(() => this.browserReady.set(true));
  }
}
