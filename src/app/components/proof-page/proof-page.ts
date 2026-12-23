import { SlideHero } from '../slide-hero/slide-hero';
import { Component, computed, input } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { CaseStudy } from '../case-study/case-study';
import { CaseStudy as StudyContent } from '../case-study/case-study.model';
import { ArtworkSlide, PerspectiveSlide } from '../perspective-slide/perspective-slide';

@Component({
  imports: [NgOptimizedImage, CaseStudy, PerspectiveSlide, SlideHero],
  selector: 'app-proof-page',
  styleUrl: './proof-page.scss',
  templateUrl: './proof-page.html',
})
export class ProofPage {
  readonly heading = input.required<string>();
  readonly content = input<StudyContent>();
  readonly composition = input<ArtworkSlide>();
  /** Set by the route when a portfolio slide points at this page; it becomes the page hero. */
  readonly heroDestination = input<string>();
  /** Pages with their own composition keep it; otherwise the slide is the hero. */
  readonly slideHero = computed(() => (this.composition() ? undefined : this.heroDestination()));
  readonly artwork = input<{
    src: string;
    alt: string;
    width: number;
    height: number;
    srcset?: string;
    sizes?: string;
  }>();
}
