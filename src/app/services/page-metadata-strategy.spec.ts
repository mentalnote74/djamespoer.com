import { homepageCanonicalPath } from '../content/campaign-path';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DOCUMENT } from '@angular/common';
import { Meta, Title } from '@angular/platform-browser';
import { provideRouter, TitleStrategy } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { PageMetadataStrategy } from './page-metadata-strategy';
import { PUBLIC_PAGES } from '../content/public-pages';
import { NOT_FOUND } from '../content/not-found';

@Component({ template: '<h1>Test page</h1>' })
class MetadataPage {}

describe('homepageCanonicalPath', () => {
  it.each([
    ['a role page', 'c-k7m2', '/c-k7m2'],
    ['a résumé link for a role', 'c-r9fa415e8173ce98', '/c-k7m2'],
    ['a résumé link without a role', 'c-r2fae07c8ca89401', '/c-p3h7'],
    ['a platform link', 'c-7b6a77cd843c956a', '/c-p3h7'],
    ['an employer card without a role', null, '/c-p3h7'],
  ])('counts %s toward a public role page', (_, view, path) => {
    expect(homepageCanonicalPath(view)).toBe(path);
  });
});

describe('public route metadata', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          ...PUBLIC_PAGES.map((p) => ({
            path: p.path,
            component: MetadataPage,
            title: p.title,
            data: { description: p.description },
          })),
          { path: 'product-journal/:date', component: MetadataPage },
          ...['c-r4v8', 'c-appqa'].map(path => ({
            path,
            component: MetadataPage,
            data: { canonicalPath: '/', homeCampaign: { viewId: 'c-r4v8' } },
          })),
          {
            path: 'test/thingamajob',
            component: MetadataPage,
            title: 'Test evaluator',
            data: { robots: 'noindex, nofollow' },
          },
          {
            path: '**',
            component: MetadataPage,
            title: NOT_FOUND.title,
            data: { description: NOT_FOUND.description, robots: 'noindex, nofollow' },
          },
        ]),
        { provide: TitleStrategy, useExisting: PageMetadataStrategy },
      ],
    }),
  );

  it('uses the untagged role homepage as the canonical for role and employer views', async () => {
    const harness = await RouterTestingHarness.create('/c-r4v8?utm_source=qa#current-work');
    const document = TestBed.inject(DOCUMENT);
    const canonical = () => document.querySelector('link[rel="canonical"]')?.getAttribute('href');
    expect(canonical()).toBe('https://djamespoer.com/c-r4v8');
    await harness.navigateByUrl('/c-appqa?utm_source=qa');
    expect(canonical()).toBe('https://djamespoer.com/c-r4v8');
    await harness.navigateByUrl('/');
    expect(canonical()).toBe('https://djamespoer.com/');
  });

  it('updates canonical, social metadata and schema across navigation without leaving the preceding page identity', async () => {
    const harness = await RouterTestingHarness.create('/about?utm_source=test#main');
    const document = TestBed.inject(DOCUMENT),
      meta = TestBed.inject(Meta);
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      'https://djamespoer.com/about',
    );
    expect(
      JSON.parse(document.getElementById('portfolio-structured-data')!.textContent!)['@graph'][2][
        '@type'
      ],
    ).toBe('ProfilePage');
    await harness.navigateByUrl('/accessibility');
    expect(TestBed.inject(Title).getTitle()).toContain('WCAG & Section 508');
    expect(meta.getTag('property="og:url"')?.content).toBe('https://djamespoer.com/accessibility');
    expect(meta.getTag('name="twitter:title"')?.content).toBe(TestBed.inject(Title).getTitle());
    expect(meta.getTag('name="robots"')?.content).toBe('index, follow');
    expect(document.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
    expect(document.querySelectorAll('#portfolio-structured-data')).toHaveLength(1);
  });

  // SCRUM-286: a page with a share image gets the large card; leaving it removes the image.
  it('gives /thingamajob its share card and WebApplication schema, then clears the image', async () => {
    const harness = await RouterTestingHarness.create('/thingamajob');
    const document = TestBed.inject(DOCUMENT),
      meta = TestBed.inject(Meta);
    expect(meta.getTag('property="og:image"')?.content).toBe(
      'https://djamespoer.com/assets/share/thingamajob.jpg',
    );
    expect(meta.getTag('property="og:image:alt"')?.content).toBeTruthy();
    expect(meta.getTag('name="twitter:card"')?.content).toBe('summary_large_image');
    const work = JSON.parse(document.getElementById('portfolio-structured-data')!.textContent!)[
      '@graph'
    ][2].mainEntity;
    expect(work['@type']).toBe('WebApplication');
    expect(work.name).toBe('Thingamajob');
    expect(meta.getTag('name="description"')!.content.length).toBeLessThanOrEqual(155);

    await harness.navigateByUrl('/accessibility');
    expect(meta.getTag('property="og:image"')).toBeNull();
    expect(meta.getTag('name="twitter:image"')).toBeNull();
    expect(meta.getTag('name="twitter:card"')?.content).toBe('summary');
  });

  it('keeps test surfaces noindex and clears public schema and descriptions on navigation', async () => {
    const harness = await RouterTestingHarness.create('/work/exl');
    await harness.navigateByUrl('/test/thingamajob');
    expect(TestBed.inject(Meta).getTag('name="robots"')?.content).toBe('noindex, nofollow');
    expect(TestBed.inject(DOCUMENT).getElementById('portfolio-structured-data')).toBeNull();
    expect(TestBed.inject(Meta).getTag('name="description"')).toBeNull();
    await harness.navigateByUrl('/about');
    expect(TestBed.inject(Meta).getTag('name="robots"')?.content).toBe('index, follow');
  });

  it('gives each dated journal page its own canonical and dated title', async () => {
    const harness = await RouterTestingHarness.create('/product-journal/2026-10-22');
    expect(TestBed.inject(Title).getTitle()).toContain('2026-10-22');
    await harness.navigateByUrl('/product-journal/2026-10-21?source=archive');
    expect(TestBed.inject(Title).getTitle()).toContain('2026-10-21');
    expect(
      TestBed.inject(DOCUMENT).querySelector('link[rel="canonical"]')?.getAttribute('href'),
    ).toBe('https://djamespoer.com/product-journal/2026-10-21');
  });

  it('does not index an unwritten journal date or publish a graph for it', async () => {
    await RouterTestingHarness.create('/product-journal/2099-01-01');
    expect(TestBed.inject(Meta).getTag('name="robots"')?.content).toBe('noindex, nofollow');
    expect(TestBed.inject(DOCUMENT).getElementById('portfolio-structured-data')).toBeNull();
  });
  it('replaces preceding page metadata with the not-found state and restores it on recovery', async () => {
    const harness = await RouterTestingHarness.create('/engineering');
    await harness.navigateByUrl('/not-a-real-page?source=test');
    const document = TestBed.inject(DOCUMENT),
      meta = TestBed.inject(Meta);
    expect(TestBed.inject(Title).getTitle()).toBe(NOT_FOUND.title);
    expect(meta.getTag('name="description"')?.content).toBe(NOT_FOUND.description);
    expect(meta.getTag('name="robots"')?.content).toBe('noindex, nofollow');
    expect(document.getElementById('portfolio-structured-data')).toBeNull();
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      'https://djamespoer.com/not-a-real-page',
    );
    await harness.navigateByUrl('/about');
    expect(meta.getTag('name="robots"')?.content).toBe('index, follow');
    expect(TestBed.inject(Title).getTitle()).not.toBe(NOT_FOUND.title);
  });
});
