import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PortfolioCarousel } from '../portfolio-carousel/portfolio-carousel';
import { BLOG_SLIDES } from '../../content/portfolio-slides';
import { LISTED_ARTICLES, ARTICLE_AUTHOR_NOTE, ARTICLE_BYLINE, articleDateLabel } from '../../content/articles';

@Component({
  selector: 'app-article-index',
  imports: [RouterLink, PortfolioCarousel],
  templateUrl: './article-index.html',
  styleUrl: './article-index.scss',
})
export class ArticleIndex {
  readonly slides = BLOG_SLIDES;
  readonly articles = LISTED_ARTICLES;
  readonly byline = ARTICLE_BYLINE;
  readonly authorNote = ARTICLE_AUTHOR_NOTE;
  readonly dateLabel = articleDateLabel;
}
