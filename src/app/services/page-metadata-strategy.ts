import { inject, Injectable } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { Meta, Title } from '@angular/platform-browser';
import {
  publicPageForPath,
  type ShareImage,
  SITE_ORIGIN,
  structuredDataForPage,
} from '../content/public-pages';
import { JOURNAL_DATES } from '../generated/journal-routes';
import { homepageCanonicalPath } from '../content/campaign-path';
import type { HomeContent } from '../content/home-content';
import {
  ActivatedRouteSnapshot,
  PRIMARY_OUTLET,
  RouterStateSnapshot,
  UrlSerializer,
  TitleStrategy,
} from '@angular/router';

@Injectable({ providedIn: 'root' })
export class PageMetadataStrategy extends TitleStrategy {
  private readonly meta = inject(Meta);
  private readonly title = inject(Title);
  private readonly document = inject(DOCUMENT);
  private readonly urlSerializer = inject(UrlSerializer);

  override updateTitle(routerState: RouterStateSnapshot): void {
    const url = this.urlSerializer.parse(routerState.url);
    url.queryParams = {};
    url.fragment = null;
    const page = publicPageForPath(this.urlSerializer.serialize(url));
    const route = this.findDeepestPrimaryRoute(routerState.root);
    const campaign = route.data['homeCampaign'] as HomeContent | null | undefined;
    const fallbackPath = campaign
      ? homepageCanonicalPath(campaign.viewId)
      : route.data['canonicalPath'] ?? this.urlSerializer.serialize(url);
    const path = page ? `/${page.path}` : fallbackPath;
    const canonicalUrl = `${SITE_ORIGIN}${path}`;
    let canonical = this.document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = this.document.createElement('link');
      canonical.rel = 'canonical';
      this.document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;

    const title = page?.title ?? this.buildTitle(routerState);

    if (title) {
      this.title.setTitle(title);
    }

    const description: unknown = page?.description ?? route.data['description'];
    const published =
      !!page &&
      (!page.path.startsWith('product-journal/') ||
        JOURNAL_DATES.includes(page.path.slice('product-journal/'.length)));
    // Utility pages outside the sitemap (e.g. sign-in) can opt in, so Lighthouse SEO stays clean.
    const indexable =
      route.data['robots'] === 'index, follow' ||
      (published && route.data['robots'] !== 'noindex, nofollow');
    this.meta.updateTag({
      name: 'robots',
      content: indexable ? 'index, follow' : route.data['robots'] ?? 'noindex, nofollow',
    });
    this.meta.updateTag({ property: 'og:url', content: canonicalUrl });
    this.meta.updateTag({ property: 'og:title', content: title ?? 'D. James Poer' });
    this.meta.updateTag({ name: 'twitter:title', content: title ?? 'D. James Poer' });

    if (typeof description === 'string') {
      this.meta.updateTag({ name: 'description', content: description });
      this.meta.updateTag({ property: 'og:description', content: description });
      this.meta.updateTag({ name: 'twitter:description', content: description });
    } else {
      this.meta.removeTag('name="description"');
      this.meta.removeTag('property="og:description"');
      this.meta.removeTag('name="twitter:description"');
    }
    this.updateShareImage(page?.image);
    this.document.getElementById('portfolio-structured-data')?.remove();
    if (page && indexable) {
      const script = this.document.createElement('script');
      script.id = 'portfolio-structured-data';
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(structuredDataForPage(page)).replace(/</g, '\\u003c');
      this.document.head.appendChild(script);
    }
  }

  /** A page with a share image gets the large link-preview card; every other page the summary card. */
  private updateShareImage(image: ShareImage | undefined): void {
    const tags: { attribute: 'property' | 'name'; key: string; content: string | undefined }[] = [
      { attribute: 'property', key: 'og:image', content: image && SITE_ORIGIN + image.path },
      { attribute: 'property', key: 'og:image:width', content: image && String(image.width) },
      { attribute: 'property', key: 'og:image:height', content: image && String(image.height) },
      { attribute: 'property', key: 'og:image:alt', content: image?.alt },
      { attribute: 'name', key: 'twitter:image', content: image && SITE_ORIGIN + image.path },
      { attribute: 'name', key: 'twitter:image:alt', content: image?.alt },
    ];
    for (const { attribute, key, content } of tags) {
      if (content) this.meta.updateTag({ [attribute]: key, content });
      else this.meta.removeTag(`${attribute}="${key}"`);
    }
    this.meta.updateTag({
      name: 'twitter:card',
      content: image ? 'summary_large_image' : 'summary',
    });
  }

  private findDeepestPrimaryRoute(route: ActivatedRouteSnapshot): ActivatedRouteSnapshot {
    const primaryChild = route.children.find((child) => child.outlet === PRIMARY_OUTLET);

    return primaryChild ? this.findDeepestPrimaryRoute(primaryChild) : route;
  }
}
