import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { afterNextRender, afterRenderEffect, Component, computed, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { applicationFitHeading, applicationProofActions, introParagraphs } from '../../content/application-intro';
import { campaignDestination, localCampaignHref } from '../../content/campaign-path';
import { defaultHomeContent, type HomeContent } from '../../content/home-content';
import { SITE_ORIGIN } from '../../content/public-pages';
import { ModuleRecovery } from '../../services/module-recovery';
import { PublicTrack } from '../../services/public-track';
import { HomeContentTree } from '../home/home-inline';
import { Icon } from '../icon/icon';
import { briefcaseBusinessIcon } from '../icon/icons/briefcase-business';
import { chevronDownIcon } from '../icon/icons/chevron-down';
import { fileTextIcon } from '../icon/icons/file-text';
import { listChecksIcon } from '../icon/icons/list-checks';
import { mailIcon } from '../icon/icons/mail';
import { printerIcon } from '../icon/icons/printer';
import { refreshCwIcon } from '../icon/icons/refresh-cw';
import { ProjectMark } from '../project-gallery/project-mark';
import { Thingamajob } from '../thingamajob/thingamajob';
import { ReferralPanel } from '../../features/referrals/referral-panel';
import { userPlusIcon } from '../icon/icons/user-plus';

/**
 * James's introduction card: the default one, or the one written for an employer.
 *
 * It attaches to a `<section class="home-profile">` so the markup stays flat. The employer
 * page rewriter (server/homepage/application-homepage.ts) and the print styles
 * (styles/components/_profile-print.scss) both select direct children of that section.
 */
@Component({
  imports: [HomeContentTree, Icon, NgTemplateOutlet, ProjectMark, PublicTrack, ReferralPanel, Thingamajob],
  selector: 'section[appMeCard]',
  templateUrl: './me-card.html',
  styleUrl: './me-card.scss',
  host: {
    // A tailored card's wrapper carries its routing code, e.g. id="c-abc123". Generic cards have none.
    '[attr.id]': 'content().cardRoute ?? null',
    '(window:beforeprint)': 'beforePrint()',
    '(window:afterprint)': 'afterPrint()',
  },
})
export class MeCard {
  readonly content = input.required<HomeContent>();
  /** The homepage card carries the page's h1. On every other page its name is an h2. */
  readonly placement = input<'home' | 'page'>('home');
  readonly showDisclosure = input(true);
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  protected readonly moduleRecovery = inject(ModuleRecovery);
  /** SCRUM-417: the Refer James panel. Its code loads the first time it opens. */
  readonly referOpen = signal(false);

  toggleReferral(): void {
    this.referOpen.update(open => !open);
  }
  readonly icons = {
    work: briefcaseBusinessIcon,
    resume: fileTextIcon,
    print: printerIcon,
    contact: mailIcon,
    fit: listChecksIcon,
    retry: refreshCwIcon,
    show: chevronDownIcon,
    refer: userPlusIcon,
  };
  readonly intro = computed(() =>
    (this.content().hasApplicationIntro || this.content().hasAudienceIntro) ? this.content().intro : defaultHomeContent.intro,
  );
  readonly paragraphs = computed(() => introParagraphs(this.intro().children));
  readonly profileActions = computed(() => {
    const content = this.content();
    const actions = this.intro().actions;
    if (content.mynetwork) return actions;
    if (content.hasApplicationIntro) return applicationProofActions(actions);
    return content.projectCards.length ? actions : actions.filter(({ href }) => href !== '#current-work');
  });
  protected readonly fitHeading = computed(() => {
    const { applicationFit, intro } = this.content();
    return applicationFit ? applicationFitHeading(applicationFit, intro.title) : '';
  });
  private readonly hasFitTool = computed(() => this.showDisclosure() && !this.content().applicationFit);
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

  constructor() {
    // A never-opened card has no widget yet. Wait for its deferred view to render.
    afterRenderEffect(() => {
      if (!this.printRequested()) return;
      if (this.hasFitTool() && !this.fitWidget() && !this.fitError()) return;
      this.printRequested.set(false);
      if (this.fitError()) {
        // Leave the existing reload action visible instead of printing a partial card.
        const disclosure = this.profileDisclosure()?.nativeElement;
        if (disclosure) disclosure.open = true;
        return;
      }
      this.document.documentElement.dataset['printCard'] = '';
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
    if (this.hasFitTool()) this.fitWidgetOpened.set(true);
    this.printRequested.set(true);
  }

  /** Off the homepage, Ctrl+P prints the page. Only the card's own button prints the card. */
  beforePrint(): void {
    if (this.placement() === 'home') this.expandPrintDetails();
  }

  afterPrint(): void {
    delete this.document.documentElement.dataset['printCard'];
    this.restorePrintDetails();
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

  /** Links keep the visitor's homepage code, the same way in-app navigation does. */
  profileActionHref(href: string): string {
    const url = this.router.currentNavigation()?.finalUrl?.toString() ?? this.router.url;
    if (href.startsWith('#') && this.placement() === 'home') {
      // Resolve fragments against the active route instead of the root base URL.
      const current = new URL(url, SITE_ORIGIN);
      return localCampaignHref(campaignDestination(current, new URL(href, current)));
    }
    if (!/^[#/]/.test(href)) return href;
    const source = new URL(url, SITE_ORIGIN);
    // The sections that fragments name exist only on the homepage.
    const target = new URL(href.startsWith('#') ? '/' + href : href, SITE_ORIGIN);
    return localCampaignHref(campaignDestination(source, target));
  }

  openCurrentWork(event: MouseEvent, href: string): void {
    if (href !== '#current-work' || event.button !== 0 ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    const work = this.document.getElementById('current-work');
    const browser = this.document.defaultView;
    if (!work || !browser) return;

    event.preventDefault();
    if (browser.location.hash !== href) {
      browser.history.pushState(browser.history.state, '', this.profileActionHref(href));
    }
    work.focus({ preventScroll: true });
    work.scrollIntoView();
  }
}
