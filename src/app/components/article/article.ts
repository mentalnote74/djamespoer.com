import { SPEEDREADER_CASE_STUDY } from '../../content/public-pages';
import { SpeedreaderConstruction } from '../speedreader-construction/speedreader-construction';
import { DOCUMENT } from '@angular/common';
import { Component, ViewEncapsulation, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ARTICLES, ARTICLE_BYLINE, articleDateLabel } from '../../content/articles';
import type { Article as ArticleContent } from './article.model';
import { destinationSlides } from '../../content/portfolio-slides';
import { SlideHero } from '../slide-hero/slide-hero';
import { HiddenCookie } from '../../features/cookie-hunt/hidden-cookie';
import { cookiePlacement } from '../../features/cookie-hunt/cookie-trail';
import { ArticleSignature } from '../article-signature/article-signature';
import { ArticleShare } from '../article-share/article-share';
import { ArticleComments } from '../../features/comments/article-comments';

import { CoffeeDrawerService } from '../../features/coffee/coffee-drawer.service';
import { SpeedReaderFeature } from '../speed-reader/speed-reader-feature';
import { SpeedReader } from '../speed-reader/speed-reader';
import type { SpeedReaderSource } from '../speed-reader/speed-reader-source';

const ARTICLE_FALLBACK_HERO = '/work/djamespoer';

@Component({
  selector: 'app-article',
  imports: [
    RouterLink,
    SlideHero,
    HiddenCookie,
    ArticleSignature,
    ArticleShare,
    ArticleComments,
    SpeedreaderConstruction,
    SpeedReader,
    SpeedReaderFeature,
  ],
  templateUrl: './article.html',
  styleUrl: './article.scss',
  // Authored innerHTML needs descendant styles; every selector is article-prefixed.
  encapsulation: ViewEncapsulation.None,
})
export class Article {
  readonly coffee = inject(CoffeeDrawerService);
  readonly article = input.required<ArticleContent>();
  readonly isSpeedreaderEditorial = computed(
    () => this.article().slug === 'reading-is-hard-apparently',
  );
  // Illustrated articles use their dedicated hero or one
  // of the djp.com slides, which SlideHero picks at random after hydration.
  readonly heroDestination = computed(() => {
    const destination = '/blognostisphere/' + this.article().slug;
    return destinationSlides(destination).length ? destination : ARTICLE_FALLBACK_HERO;
  });
  readonly byline = ARTICLE_BYLINE;
  readonly speedreaderCaseStudy = SPEEDREADER_CASE_STUDY;
  // This hero paints its own kicker and subtitle on the factory. Other articles
  // keep the subtitle in the magazine header.
  readonly heroEyebrow = computed(() =>
    this.article().slug === 'the-tyranny-of-good-enough' ? 'Blognostisphere' : '',
  );
  readonly heroDeck = computed(() =>
    this.article().slug === 'the-tyranny-of-good-enough' ? (this.article().subtitle ?? '') : '',
  );
  // inline sits after the signature. early sits under the byline, before the essay.
  readonly cookieSlot = computed(() => cookiePlacement('/blognostisphere/' + this.article().slug));
  readonly publishedLabel = computed(() => articleDateLabel(this.article().publishedDate));
  readonly words = computed(
    () =>
      this.article()
        .body.replace(/<[^>]+>/g, ' ')
        .match(/\S+/g)?.length ?? 0,
  );
  // Derived from the authored body (about 230 words per minute), never hand-entered.
  readonly readMinutes = computed(() => Math.max(1, Math.ceil(this.words() / 230)));
  // SCRUM-299: the article's readable text, prepared only when a visitor opens
  // Speedreader. A new function per article, so the reader resets between articles.
  private readonly document = inject(DOCUMENT);
  readonly readableSource = computed((): SpeedReaderSource => {
    const body = this.article().body;
    return () =>
      import('./article-readable').then(({ articleReadableContent }) =>
        articleReadableContent(body, this.document),
      );
  });
  readonly related = computed(() => ARTICLES.filter((item) => item.slug !== this.article().slug));
}
