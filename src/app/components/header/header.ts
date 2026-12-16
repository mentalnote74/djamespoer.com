import { Icon } from '../icon/icon';
import { userRoundIcon } from '../icon/icons/user-round';
import { briefcaseBusinessIcon } from '../icon/icons/briefcase-business';
import { bookOpenIcon } from '../icon/icons/book-open';
import { newspaperIcon } from '../icon/icons/newspaper';
import { layersIcon } from '../icon/icons/layers';
import { menuIcon } from '../icon/icons/menu';
import { chevronDownIcon } from '../icon/icons/chevron-down';
import { downloadIcon } from '../icon/icons/download';
import { mailIcon } from '../icon/icons/mail';
import { coffeeIcon } from '../icon/icons/coffee';
import { circleUserRoundIcon } from '../icon/icons/circle-user-round';
import { logInIcon } from '../icon/icons/log-in';
import { AuthApi } from '../../features/auth/auth-api';
import { CoffeeDrawerService } from '../../features/coffee/coffee-drawer.service';
import { PublicTrack } from '../../services/public-track';
import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { Bedlam } from '../bedlam/bedlam';
import { LISTED_ARTICLES } from '../../content/public-pages';
import { SOCIAL_PROFILES } from '../../content/social-profiles';
import {
  campaignDestination,
  homepageCampaignId,
  localCampaignHref,
  publishedHomepageCampaigns,
} from '../../content/campaign-path';

@Component({
  imports: [Icon, PublicTrack, RouterLink, RouterLinkActive, Bedlam],
  selector: 'app-header',
  styleUrl: './header.scss',
  templateUrl: './header.html',
  host: {
    '(keydown.escape)': 'closeFromEscape($event)',
    '(document:pointerdown)': 'closeOnPointerOutside($event)',
  },
})
export class Header {
  protected readonly icons = {
    userRound: userRoundIcon,
    briefcaseBusiness: briefcaseBusinessIcon,
    bookOpen: bookOpenIcon,
    newspaper: newspaperIcon,
    layers: layersIcon,
    menu: menuIcon,
    chevronDown: chevronDownIcon,
    download: downloadIcon,
    mail: mailIcon,
    coffee: coffeeIcon,
    circleUserRound: circleUserRoundIcon,
    logIn: logInIcon,
  };
  readonly socialProfiles = SOCIAL_PROFILES;
  readonly coffee = inject(CoffeeDrawerService);
  readonly auth = inject(AuthApi);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly router = inject(Router);
  private readonly activeUrl = signal('/');
  readonly homeHref = computed(() => {
    const source = new URL(this.activeUrl(), 'https://djamespoer.com');
    return localCampaignHref(campaignDestination(source, new URL('/', source)));
  });
  readonly onHomepage = computed(() => {
    const path = this.activeUrl().split(/[?#]/, 1)[0];
    return path === '/' || !!homepageCampaignId(path);
  });

  goHome(event: MouseEvent): void {
    if (event.defaultPrevented || event.button !== 0 ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const href = this.homeHref();
    const code = homepageCampaignId(href.split(/[?#]/, 1)[0]);
    // A document navigation loads the current application record from the Worker.
    if (code && !publishedHomepageCampaigns.includes(code)) return;
    event.preventDefault();
    void this.router.navigateByUrl(href);
  }
  readonly identityPaused = input(false);
  readonly mobileOpen = signal(false);
  readonly openSection = signal<
    'about' | 'work' | 'case-studies' | 'masterclass' | 'articles' | null
  >(null);
  readonly articles = LISTED_ARTICLES;
  readonly masterclass = [
    { path: '/engineering', label: 'Masterclass in Engineering' },
    { path: '/ux-product', label: 'Masterclass in UX & Product' },
    { path: '/accessibility', label: 'Masterclass in Accessibility' },
    { path: '/ai', label: 'Masterclass in AI & Innovation' },
    { path: '/creative', label: 'Masterclass in Creative Design' },
    { path: '/impact', label: 'Masterclass in Impact' },
  ];
  readonly work = [
    { path: '/work/exl', label: 'EXL / LifePRO' },
    { path: '/work/ips', label: 'IPS / PowerSchool' },
    { path: '/work/tcc', label: 'TCC Software Solutions' },
    { path: '/work/dr', label: 'Dreyer & Reinbold' },
  ];
  readonly caseStudies = [
    { path: '/work/djamespoer', label: 'djamespoer.com' },
    { path: '/thingamajob', label: 'Thingamajob' },
    { path: '/buildometer', label: 'Buildometer' },
    { path: '/case-studies/creative-town', label: 'Creative Town' },
    { path: '/case-studies/shady-white-van', label: 'Shady White Van' },
    ...this.work.map((link) =>
      link.path === '/work/exl'
        ? { ...link, path: '/case-studies/exl' }
        : link.path === '/work/ips'
          ? { ...link, path: '/case-studies/ips' }
          : link.path === '/work/tcc'
            ? { ...link, path: '/case-studies/tcc' }
            : link.path === '/work/dr'
              ? { ...link, path: '/case-studies/dr' }
              : link,
    ),
  ];
  private sectionButton: HTMLButtonElement | null = null;
  private menuButton: HTMLButtonElement | null = null;

  constructor() {
    afterNextRender(() => this.auth.restoreHint());
    this.activeUrl.set(this.router.currentNavigation()?.finalUrl?.toString() ?? this.router.url);
    this.router
      .events.pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe((event) => {
        if (event instanceof NavigationEnd) {
          this.activeUrl.set(event.urlAfterRedirects);
          this.mobileOpen.set(false);
          this.openSection.set(null);
        }
      });
  }

  openAboutCoffee(): void {
    // Return from the dialog to a visible trigger after collapsing the submenu/mobile menu.
    const trigger = this.mobileOpen() ? this.menuButton : this.sectionButton;
    this.openSection.set(null);
    this.mobileOpen.set(false);
    trigger?.focus();
    this.coffee.open();
  }

  closeOnFocusLeave(event: FocusEvent): void {
    const navigation = event.currentTarget as HTMLElement;
    // Touch browsers may blur the trigger without focusing the pressed link.
    // A null relatedTarget is not evidence of leaving; hiding now cancels its click.
    if (event.relatedTarget instanceof Node && !navigation.contains(event.relatedTarget)) {
      this.openSection.set(null);
    }
  }

  closeOnPointerOutside(event: Event): void {
    if (event.target instanceof Node && !this.element.nativeElement.contains(event.target)) {
      this.openSection.set(null);
    }
  }

  toggleMenu(button: HTMLButtonElement): void {
    this.menuButton = button;
    this.mobileOpen.update((open) => !open);
    this.openSection.set(null);
  }

  toggleSection(
    section: 'about' | 'work' | 'case-studies' | 'masterclass' | 'articles',
    button: HTMLButtonElement,
  ): void {
    this.sectionButton = button;
    this.openSection.update((open) => (open === section ? null : section));
  }

  closeFromEscape(event: Event): void {
    if (this.openSection()) {
      this.openSection.set(null);
      this.sectionButton?.focus();
    } else if (this.mobileOpen()) {
      this.mobileOpen.set(false);
      this.menuButton?.focus();
    } else {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  }
}
