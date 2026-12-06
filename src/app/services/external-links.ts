import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';

/** Hosts that count as this site, so their links stay in the same tab. */
const SITE_HOSTS = new Set(['djamespoer.com', 'www.djamespoer.com']);

/**
 * Every link that leaves the site opens in a new tab, so visitors keep their place here.
 * One capture-phase listener covers every link: those in templates, in article HTML set with
 * innerHTML, and in prerendered pages. The browser reads `target` after the click finishes
 * dispatching, so setting it here sends the link to a new tab without cancelling it.
 */
@Injectable({ providedIn: 'root' })
export class ExternalLinks {
  private readonly document = inject(DOCUMENT);
  private started = false;

  start(): void {
    if (this.started) return;
    this.started = true;
    this.document.addEventListener('click', (event) => this.handle(event), true);
  }

  private handle(event: Event): void {
    const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (!(link instanceof HTMLAnchorElement) || !isOffSite(link, this.document)) return;
    if (!link.target || link.target === '_self') link.target = '_blank';
    const rel = new Set(link.rel.split(/\s+/).filter(Boolean));
    rel.add('noopener');
    link.rel = [...rel].join(' ');
  }
}

export function isOffSite(link: HTMLAnchorElement, document: Document): boolean {
  if (link.protocol !== 'http:' && link.protocol !== 'https:') return false;
  const here = document.location?.hostname;
  return link.hostname !== here && !SITE_HOSTS.has(link.hostname);
}
