import { NearViewport } from '../../layout/near-viewport/near-viewport';
import { Icon } from '../icon/icon';
import { accessibilityIcon } from '../icon/icons/accessibility';
import { cookieIcon } from '../icon/icons/cookie';
import { paletteIcon } from '../icon/icons/palette';
import { chevronDownIcon } from '../icon/icons/chevron-down';
import { fileTextIcon } from '../icon/icons/file-text';
import { scrollTextIcon } from '../icon/icons/scroll-text';
import { shieldCheckIcon } from '../icon/icons/shield-check';
import { PublicAnalytics } from '../../services/public-analytics';
import { inject } from '@angular/core';
import { CookiePreferencesService } from '../../features/cookie-preferences/cookie-preferences.service';
import {
  afterNextRender,
  Component,
  ElementRef,
  Injector,
  model,
  signal,
  viewChild,
} from '@angular/core';

import { ThemeState, type ThemeSelection } from '../../services/theme-state';
import { SOCIAL_PROFILES } from '../../content/social-profiles';
import { PublicTrack } from '../../services/public-track';
import { BUILD_CHANNEL, BUILD_COMMIT, BUILD_VERSION } from '../../generated/build-info';

import { pauseIcon } from '../icon/icons/pause';
import { playIcon } from '../icon/icons/play';
import { xIcon } from '../icon/icons/x';

@Component({
  imports: [Icon, PublicTrack, NearViewport],
  selector: 'app-footer',
  styleUrl: './footer.scss',
  templateUrl: './footer.html',
  host: { '(document:pointerdown)': 'closeThemeOnPointerOutside($event)' },
})
export class Footer {
  protected readonly icons = {
    pause: pauseIcon,
    play: playIcon,
    x: xIcon,
    accessibility: accessibilityIcon,
    cookie: cookieIcon,
    palette: paletteIcon,
    chevronDown: chevronDownIcon,
    fileText: fileTextIcon,
    scrollText: scrollTextIcon,
    shieldCheck: shieldCheckIcon,
  };
  readonly socialProfiles = SOCIAL_PROFILES;
  readonly themeState = inject(ThemeState);
  readonly themeOpen = signal(false);
  readonly toggleTheme = (open: boolean): boolean => !open;
  private readonly themePanel = viewChild<ElementRef<HTMLElement>>('themePanel');
  selectTheme(theme: ThemeSelection, trigger: HTMLButtonElement): void {
    this.themeState.setTheme(theme);
    this.themeOpen.set(false);
    trigger.focus();
  }
  closeThemeOnFocusLeave(event: FocusEvent): void {
    if (
      event.relatedTarget instanceof Node &&
      !this.themePanel()?.nativeElement.contains(event.relatedTarget)
    )
      this.themeOpen.set(false);
  }
  closeThemeOnPointerOutside(event: Event): void {
    if (event.target instanceof Node && !this.themePanel()?.nativeElement.contains(event.target))
      this.themeOpen.set(false);
  }
  closeThemeFromEscape(event: Event): void {
    if (!this.themeOpen()) return;
    this.themeOpen.set(false);
    this.themePanel()?.nativeElement.querySelector<HTMLButtonElement>('button')?.focus();
    event.preventDefault();
    event.stopPropagation();
  }
  private readonly analytics = inject(PublicAnalytics);
  openCookieSettings(event: MouseEvent): void {
    if (event.isTrusted) this.analytics.track('cookie_settings_open', { location: 'footer' });
    this.cookies.openSettings();
  }
  readonly cookies = inject(CookiePreferencesService);
  readonly identityPaused = model(false);
  readonly toggleIdentity = (paused: boolean): boolean => !paused;
  readonly currentYear = new Date().getFullYear();
  /** Which release is live, matching git tag v<version> and /version.json. */
  readonly buildLabel = BUILD_VERSION
    ? `Release ${BUILD_VERSION} · ${BUILD_COMMIT}`
    : `${BUILD_CHANNEL === 'preview' ? 'Preview' : 'Local'} build · ${BUILD_COMMIT}`;

  readonly accessibilityStatementOpen = signal(false);
  private readonly injector = inject(Injector);
  private readonly accessibilityHeading =
    viewChild<ElementRef<HTMLHeadingElement>>('accessibilityHeading');
  private readonly accessibilityTrigger =
    viewChild<ElementRef<HTMLButtonElement>>('accessibilityTrigger');

  toggleAccessibilityStatement(): void {
    this.accessibilityStatementOpen.update((open) => !open);
    if (this.accessibilityStatementOpen()) {
      afterNextRender(
        () => {
          const heading = this.accessibilityHeading()?.nativeElement;
          heading?.focus({ preventScroll: true });
          heading?.scrollIntoView({ block: 'start', behavior: 'instant' });
        },
        { injector: this.injector },
      );
    }
  }

  closeAccessibilityStatement(): void {
    this.accessibilityStatementOpen.set(false);
    this.accessibilityTrigger()?.nativeElement.focus();
  }
}
