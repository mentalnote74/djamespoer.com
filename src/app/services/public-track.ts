import { DOCUMENT } from '@angular/common';
import { Directive, ElementRef, inject, input } from '@angular/core';
import {
  BriefSurface,
  Location,
  PublicAnalytics,
  Source,
  Slide,
  publicPath,
} from './public-analytics';
import { resumeAsset } from '../content/resume-versions';
@Directive({
  selector: 'a[data-public-track]',
  host: { '(click)': 'activate($event)', '(auxclick)': 'activate($event)' },
})
export class PublicTrack {
  readonly trackLocation = input<Location>('page-content', { alias: 'data-track-location' });
  readonly trackSource = input<Source>('page-content', { alias: 'data-track-source' });
  readonly trackSlide = input<Slide>(undefined, { alias: 'data-track-slide' });
  /** SCRUM-281: set on hiring-brief links so contact and résumé events say which brief. */
  readonly trackSurface = input<BriefSurface>(undefined, { alias: 'data-track-surface' });
  private readonly anchor = inject<ElementRef<HTMLAnchorElement>>(ElementRef);
  private readonly document = inject(DOCUMENT);
  private readonly analytics = inject(PublicAnalytics);
  activate(event: MouseEvent): void {
    if (!event.isTrusted || (event.type === 'auxclick' ? event.button !== 1 : event.button !== 0))
      return;
    try {
      const anchor = this.anchor.nativeElement;
      const target = new URL(anchor.href, this.document.location.href);
      const location = this.trackLocation(),
        source = this.trackSource(),
        surface = this.trackSurface();
      const page = this.document.location.pathname;
      // The retired short form keeps its id for links already sent; every
      // listed version (SCRUM-381) reports its own role and version id.
      const resume =
        target.pathname === '/assets/resume/d-james-poer-resume.pdf'
          ? 'public-current'
          : resumeAsset(target.pathname);
      if (target.protocol === 'mailto:') {
        if (surface) this.analytics.track('brief_contact', { location, surface }, page);
        else this.analytics.track('contact_click', { location, contact_method: 'email' }, page);
      }
      else if (target.origin === this.document.location.origin) {
        if (anchor.hasAttribute('download') && resume)
          this.analytics.track(
            'resume_download',
            { location, asset_name: resume, resume_id: resume, ...(surface ? { surface } : {}) },
            page,
          );
        const route = publicPath(target.pathname);
        if (route === '/thingamajob')
          this.analytics.track(
            'thingamajob_open',
            { location, source, destination_path: '/thingamajob' },
            page,
          );
        const employers = {
          '/work/djamespoer': 'djamespoer',
          '/work/exl': 'exl',
          '/case-studies/exl': 'exl',
          '/work/ips': 'ips',
          '/case-studies/ips': 'ips',
          '/work/tcc': 'tcc',
          '/case-studies/tcc': 'tcc',
          '/work/dr': 'dr',
          '/case-studies/dr': 'dr',
        } as const;
        if (route in employers) {
          const employer = employers[route as keyof typeof employers];
          this.analytics.track(
            source === 'work' || (source === 'thingamajob-brief' && target.pathname.startsWith('/work/'))
              ? 'work_open'
              : 'case_study_open',
            { location, employer, source },
            page,
          );
        }
        if (
          source === 'thingamajob-brief' &&
          ['/case-studies/shady-white-van', '/case-studies/creative-town', '/buildometer'].includes(
            target.pathname,
          )
        ) this.analytics.track('case_study_open', { location, source }, page);
        // The shared route-link listener records carousel context once for every registered slide.
      } else {
        // Profile types only, never send handles, full URLs or queries. Repositories are not profiles.
        if (target.hostname === 'www.linkedin.com' && /^\/in\/[^/]+\/?$/.test(target.pathname))
          this.analytics.track('external_profile_click', { location, profile: 'linkedin' }, page);
        if (target.hostname === 'github.com' && /^\/[^/]+\/?$/.test(target.pathname))
          this.analytics.track('external_profile_click', { location, profile: 'github' }, page);
        if (target.hostname === 'x.com' && /^\/[^/]+\/?$/.test(target.pathname))
          this.analytics.track('external_profile_click', { location, profile: 'x' }, page);
        if (target.hostname === 'www.facebook.com' && /^\/[^/]+\/?$/.test(target.pathname))
          this.analytics.track('external_profile_click', { location, profile: 'facebook' }, page);
        if (target.hostname === 'bsky.app' && /^\/profile\/[^/]+\/?$/.test(target.pathname))
          this.analytics.track('external_profile_click', { location, profile: 'bluesky' }, page);
      }
    } catch {
      /* Preserve native activation/navigation when telemetry is unavailable. */
    }
  }
}
