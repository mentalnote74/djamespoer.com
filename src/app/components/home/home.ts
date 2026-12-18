import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { KeyboardIntent } from './../../services/keyboard-intent';
import { HOMEPAGE_SLIDES } from '../../content/portfolio-slides';
import { Thingamajob } from '../thingamajob/thingamajob';
import { PortfolioCarousel } from '../portfolio-carousel/portfolio-carousel';
import { PublicTrack } from '../../services/public-track';
import { ModuleRecovery } from '../../services/module-recovery';
import { afterNextRender, afterRenderEffect, Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { defaultHomeContent, type HomeContent } from '../../content/home-content';
import { applicationProofActions, defaultApplicationFitSummary } from '../../content/application-intro';
import { DailyScrumBrief } from '../daily-scrum-brief/daily-scrum-brief';
import { HiddenCookie } from '../../features/cookie-hunt/hidden-cookie';
import { ProjectGallery } from '../project-gallery/project-gallery';
import { ProjectMark } from '../project-gallery/project-mark';
import { HomeBlockExposure } from './home-block-exposure';
import { HomeContentTree } from './home-inline';
import { Icon } from '../icon/icon';
import { briefcaseBusinessIcon } from '../icon/icons/briefcase-business';
import { fileTextIcon } from '../icon/icons/file-text';
import { printerIcon } from '../icon/icons/printer';
import { listChecksIcon } from '../icon/icons/list-checks';
import { mailIcon } from '../icon/icons/mail';
import { chevronDownIcon } from '../icon/icons/chevron-down';
import { xIcon } from '../icon/icons/x';
import { refreshCwIcon } from '../icon/icons/refresh-cw';
import { RigbyPreferences } from '../../features/cookie-preferences/rigby-preferences';
import { CookiePreferencesService } from '../../features/cookie-preferences/cookie-preferences.service';

@Component({
  imports: [
    PortfolioCarousel,
    Thingamajob,
    HomeContentTree,
    HomeBlockExposure,
    ProjectMark,
    ProjectGallery,
    DailyScrumBrief,
    HiddenCookie,
    Icon,
    PublicTrack,
    NgTemplateOutlet,
  ],
  selector: 'app-home',
  templateUrl: './home.html',
  styleUrls: ['./home.scss', './portrait.scss'],
  host: {
    '(window:beforeprint)': 'expandPrintDetails()',
    '(window:afterprint)': 'restorePrintDetails()',
  },
})
export class Home {
  private readonly route = inject(ActivatedRoute);
  private readonly document = inject(DOCUMENT);
  protected readonly moduleRecovery = inject(ModuleRecovery);
  private readonly router = inject(Router);
  private readonly routeData = toSignal(this.route.data, { requireSync: true });
  readonly content = computed<HomeContent>(
    () => this.routeData()['homeCampaign'] ?? defaultHomeContent,
  );
  readonly opening = computed(() => {
    const [first, ...rest] = this.content().body;
    if (typeof first === 'string' || first?.tag !== 'section') return null;
    const [heading, ...children] = first.children;
    if (typeof heading === 'string' || heading?.tag !== 'h2') return null;
    // The heading is rendered before the project gallery, so its continuation
    // is a layout wrapper without its own section heading.
    return {
      heading,
      body: [{ tag: 'div' as const, attrs: { class: first.attrs?.['class'], id: first.attrs?.['id'] }, children }, ...rest],
    };
  });
  readonly intro = computed(() =>
    this.content().hasApplicationIntro ? this.content().intro : defaultHomeContent.intro,
  );
  readonly profileActions = computed(() => {
    const content = this.content();
    const actions = this.intro().actions;
    if (content.hasApplicationIntro) return applicationProofActions(actions);
    return content.projectCards.length ? actions : actions.filter(({ href }) => href !== '#current-work');
  });
  readonly view = computed(() => {
    return this.content().viewId ?? 'default';
  });
  protected readonly fitSummary = defaultApplicationFitSummary;
  readonly fitWidgetOpened = signal(false);
  private readonly profileDisclosure = viewChild<ElementRef<HTMLDetailsElement>>('profileDisclosure');
  private readonly fitWidget = viewChild('fitWidget');
  private readonly fitError = viewChild('fitError');
  private readonly printRequested = signal(false);
  private readonly closedPrintDetails = new Set<HTMLDetailsElement>();
  readonly portrait = computed(() => {
    const portrait = this.intro().portrait ?? defaultHomeContent.intro.portrait;
    if (!portrait) return null;
    const srcset = (format: 'avif' | 'webp') =>
      portrait.variants?.map(variant => variant[format] + ' ' + variant.width + 'w').join(', ');
    return { ...portrait, avif: srcset('avif'), webp: srcset('webp') };
  });
  readonly portraitSizes = '(min-width: 800px) 9rem, 5.5rem';
  readonly identity = { title: defaultHomeContent.intro.title, subtitle: defaultHomeContent.role };
  readonly keyboard = inject(KeyboardIntent);
  readonly carouselVisible = signal(true);
  toggleCarousel(): void {
    this.carouselVisible.update((visible) => !visible);
  }
  readonly carouselLabel = computed(() =>
    this.carouselVisible() ? 'Hide carousel' : 'Show carousel',
  );
  readonly icons = {
    work: briefcaseBusinessIcon,
    resume: fileTextIcon,
    print: printerIcon,
    contact: mailIcon,
    fit: listChecksIcon,
    hide: xIcon,
    retry: refreshCwIcon,
    show: chevronDownIcon,
  };
  private readonly rigby = inject(RigbyPreferences);
  private readonly cookiePreferences = inject(CookiePreferencesService);
  readonly slides = computed(() =>
    this.content().carouselSlides.flatMap(id => {
      const slide = HOMEPAGE_SLIDES.find(item => item.id === id);
      return slide ? [slide] : [];
    }),
  );
  constructor() {
    // A never-opened card has no widget yet. Wait for its deferred view to render.
    afterRenderEffect(() => {
      if (!this.printRequested()) return;
      if (!this.content().applicationFit && !this.fitWidget() && !this.fitError()) return;
      this.printRequested.set(false);
      if (this.fitError()) {
        // Leave the existing reload action visible instead of printing a partial card.
        const disclosure = this.profileDisclosure()?.nativeElement;
        if (disclosure) disclosure.open = true;
        return;
      }
      this.expandPrintDetails();
      this.document.defaultView?.print();
    });

    // Native details can open before Angular handles its first toggle event.
    afterNextRender(() => {
      const disclosure = this.profileDisclosure()?.nativeElement;
      const restoredOpen = this.document.documentElement.dataset['homeFitOpen'] === 'true';
      delete this.document.documentElement.dataset['homeFitOpen'];
      if (!disclosure) return;
      const retry = this.moduleRecovery.takeHomepageFitRetry();
      if (restoredOpen || retry) disclosure.open = true;
      if (disclosure.open) this.fitWidgetOpened.set(true);
    });
  }

  printCard(): void {
    if (!this.content().applicationFit) this.fitWidgetOpened.set(true);
    this.printRequested.set(true);
  }

  expandPrintDetails(): void {
    const disclosure = this.profileDisclosure()?.nativeElement;
    if (!disclosure) return;

    for (const details of [disclosure, ...disclosure.querySelectorAll('details')]) {
      if (details.open) continue;
      this.closedPrintDetails.add(details);
      details.open = true;
    }
  }

  restorePrintDetails(): void {
    for (const details of this.closedPrintDetails) details.open = false;
    this.closedPrintDetails.clear();
  }

  profileActionHref(href: string): string {
    if (!href.startsWith('#')) return href;
    // Resolve fragments against the active route instead of the root base URL.
    const url = this.router.currentNavigation()?.finalUrl?.toString() ?? this.router.url;
    return url.split('#', 1)[0] + href;
  }

  openCurrentWork(event: MouseEvent, href: string): void {
    if (href !== '#current-work' || event.button !== 0 ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    const work = this.document.getElementById('current-work');
    const browser = this.document.defaultView;
    if (!work || !browser) return;

    event.preventDefault();
    if (browser.location.hash !== href) {
      const { pathname, search } = browser.location;
      browser.history.pushState(browser.history.state, '', pathname + search + href);
    }
    work.focus({ preventScroll: true });
    work.scrollIntoView();
  }

  openRigbyControls(): void {
    if (this.rigby.enabled()) this.rigby.controlsRequested.set(true);
    else this.cookiePreferences.openSettings();
  }

}
