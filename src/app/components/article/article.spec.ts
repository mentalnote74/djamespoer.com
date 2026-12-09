import { Component, input } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Article } from './article';
import { SlideHero } from '../slide-hero/slide-hero';
import { ARTICLES } from '../../content/articles';
import { interiorRoutes } from '../../app.routes.interior';
import type { Article as ArticleContent } from './article.model';

@Component({ selector: 'app-slide-hero', template: '<h1>{{ heading() }}</h1>' })
class HeroStub {
  readonly destination = input.required<string>();
  readonly heading = input.required<string>();
  readonly eyebrow = input('');
  readonly subheading = input('');
}

describe('article heading and hero composition', () => {
  // Keep one H1 for both illustrated and text-only openings.
  for (const { slug } of ARTICLES) {
    it(`renders the correct opening and one article H1 for ${slug}`, async () => {
      const summary = ARTICLES.find((article) => article.slug === slug);
      expect(summary).toBeDefined();
      TestBed.configureTestingModule({ imports: [Article], providers: [provideRouter([])] });
      TestBed.overrideComponent(Article, {
        remove: { imports: [SlideHero] },
        add: { imports: [HeroStub] },
      });
      // The deferred comments block has external resources to resolve after an override.
      await TestBed.compileComponents();
      const fixture = TestBed.createComponent(Article);
      fixture.componentRef.setInput('article', {
        ...summary,
        body: '<p>Article body.</p>',
        sources: [],
      });
      fixture.detectChanges();
      await fixture.whenStable();
      const root: HTMLElement = fixture.nativeElement;
      expect(root.querySelectorAll('h1')).toHaveLength(1);
      expect(root.querySelector('h1')?.textContent).toBe(summary?.title);
      const isSpeedreaderEditorial = slug === 'reading-is-hard-apparently';
      expect(root.querySelectorAll('app-slide-hero')).toHaveLength(isSpeedreaderEditorial ? 0 : 1);
      expect(root.querySelectorAll('app-speedreader-construction')).toHaveLength(
        isSpeedreaderEditorial ? 1 : 0,
      );
      expect(root.querySelector('.blognostisphere-article__body')?.textContent).toBe(
        'Article body.',
      );
      expect(root.querySelector('.magazine-kicker a')?.getAttribute('href')).toBe('/blognostisphere');
      expect(root.querySelectorAll('app-speed-reader-feature')).toHaveLength(
        isSpeedreaderEditorial ? 1 : 0,
      );
    });
  }
  it('resolves every existing and new article by slug after publication-date sorting', async () => {
    for (const summary of ARTICLES) {
      const route = interiorRoutes.find(
        (route) => route.path === `blognostisphere/${summary.slug}`,
      );
      expect(route?.loadComponent).toBeTypeOf('function');
      const resolve = route?.resolve?.['article'] as () => Promise<ArticleContent>;
      const content = await TestBed.runInInjectionContext(resolve);
      expect(content.slug).toBe(summary.slug);
      expect(content.title).toBe(summary.title);
      expect(content.body.length).toBeGreaterThan(100);
      // SCRUM-189: every article carries at least one pull quote.
      const template = document.createElement('template');
      template.innerHTML = content.body;
      expect(template.content.querySelector('figure.editorial-pullquote > blockquote')).not.toBeNull();
      expect(Array.from(template.content.children).every((block) => block.id)).toBe(true);
    }
  });
});

describe('article signature', () => {
  for (const article of ARTICLES) {
    it(`signs ${article.slug} as Blognosticator with one donkey note`, async () => {
      TestBed.configureTestingModule({ imports: [Article], providers: [provideRouter([])] });
      TestBed.overrideComponent(Article, {
        remove: { imports: [SlideHero] },
        add: { imports: [HeroStub] },
      });
      // The deferred comments block has external resources to resolve after an override.
      await TestBed.compileComponents();
      const fixture = TestBed.createComponent(Article);
      fixture.componentRef.setInput('article', { ...article, body: '<p>Body.</p>', sources: [] });
      fixture.detectChanges();
      await fixture.whenStable();
      const root: HTMLElement = fixture.nativeElement;
      expect(root.querySelector('footer .article-signature__name')?.textContent ?? '').toContain(
        'Blognosticator',
      );
      const notes = root.querySelectorAll('#article-author-note');
      expect(notes).toHaveLength(1);
      expect(notes[0].textContent).toContain('emotional-support donkey');
      // The byline's asterisk lands on the note inside the signature.
      expect(root.querySelector('header a[href="#article-author-note"]')).not.toBeNull();
    });
  }
});
