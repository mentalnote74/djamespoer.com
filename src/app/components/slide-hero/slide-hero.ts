import { Component, computed, input, linkedSignal } from '@angular/core';
import { chooseSlide, destinationSlides } from '../../content/portfolio-slides';
import { SlideVisual } from '../slide-visual/slide-visual';

@Component({
  selector: 'app-slide-hero',
  imports: [SlideVisual],
  templateUrl: './slide-hero.html',
  styleUrl: './slide-hero.scss',
  host: {
    '[class.stage-locked]': 'stageLocked()',
  },
})
export class SlideHero {
  readonly destination = input.required<string>();
  readonly heading = input.required<string>();
  readonly eyebrow = input('');
  readonly subheading = input('');
  readonly selected = linkedSignal(() => destinationSlides(this.destination())[0]);
  /**
   * The djp.com family replaces its prerendered opener after hydration.
   * The host keeps the 3:1 stage while that next variant's chunk loads.
   */
  protected readonly stageLocked = computed(() => {
    const slides = destinationSlides(this.destination());
    return slides.length > 1 && slides.every((slide) => slide.family === 'djp');
  });

  private initializedDestination: string | undefined;
  selectVariant(): void {
    if (this.initializedDestination === this.destination()) return;
    this.initializedDestination = this.destination();
    // Changing an unhydrated @defer/@switch branch can retain the server view.
    // Wait for the real child view, then replace the keyed hero view once. Its
    // entire old deferred artwork is destroyed, rather than reused across variants.
    const variants = destinationSlides(this.destination());
    if (variants.length > 1) this.selected.set(chooseSlide(variants));
  }
}
