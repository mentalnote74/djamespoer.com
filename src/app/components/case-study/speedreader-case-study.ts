import { ArticleShare } from '../article-share/article-share';
import { Component, computed, input } from '@angular/core';
import type { Article } from '../article/article.model';
import { SpeedreaderConstruction } from '../speedreader-construction/speedreader-construction';
import { CaseStudy } from './case-study';

@Component({
  selector: 'app-speedreader-case-study',
  imports: [CaseStudy, SpeedreaderConstruction, ArticleShare],
  template: `
    <app-case-study [study]="study()">
      <app-speedreader-construction class="case-study-hero" [showEvidence]="true" />
      @if (content().byline; as byline) {
        <p>{{ byline }}</p>
      }
      <div
        class="speedreader-case-study__body"
        [innerHTML]="content().publishedBody ?? content().body"
      ></div>
      @if (content().signoff; as signoff) {
        <p>{{ signoff }}</p>
      }
      <app-article-share
        [slug]="content().slug"
        [title]="content().title"
        pagePath="/case-studies/speedreader"
      />
      @if (content().sources.length) {
        <section aria-labelledby="speedreader-sources-heading">
          <h2 id="speedreader-sources-heading">Sources</h2>
          <ul>
            @for (source of content().sources; track source.url) {
              <li>
                <a [href]="source.url">{{ source.label }}</a>
              </li>
            }
          </ul>
        </section>
      }
    </app-case-study>
  `,
})
export class SpeedreaderCaseStudy {
  readonly content = input.required<Article>();
  readonly study = computed(() => ({
    title: this.content().heading ?? this.content().title,
    subtitle: this.content().dek,
    sections: [],
  }));
}
