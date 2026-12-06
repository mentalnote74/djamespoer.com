import { CookiePreferencesService } from './features/cookie-preferences/cookie-preferences.service';
import { RigbyPreferences } from './features/cookie-preferences/rigby-preferences';
import { MobileDelivery } from './services/mobile-delivery';
import { CookieLoadError } from './features/cookie-preferences/cookie-load-error';
import { CookiePreferences } from './features/cookie-preferences/cookie-preferences';
import { CoffeeDrawer } from './features/coffee/coffee-drawer';
import { CoffeeDrawerService } from './features/coffee/coffee-drawer.service';
import { Component, ElementRef, afterNextRender, inject, signal } from '@angular/core';
import { Footer } from './components/footer/footer';
import { Header } from './components/header/header';
import { Page } from './layout/page/page';
import { ThemeState } from './services/theme-state';
import { ModuleRecovery } from './services/module-recovery';
import { ExternalLinks } from './services/external-links';

@Component({
  imports: [Footer, Header, Page, CookiePreferences, CookieLoadError, CoffeeDrawer],
  selector: 'app-root',
  host: { '[class.with-rigby]': 'rigby.enabled()' },
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  readonly themeState = inject(ThemeState);
  readonly moduleRecovery = inject(ModuleRecovery);
  readonly rigby = inject(RigbyPreferences);
  readonly cookies = inject(CookiePreferencesService);
  readonly coffee = inject(CoffeeDrawerService);
  readonly delivery = inject(MobileDelivery);
  private readonly externalLinks = inject(ExternalLinks);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly identityPaused = signal(false);

  constructor() {
    afterNextRender(() => {
      this.externalLinks.start();
      this.coffee.resumeCheckout();
    });
  }

  skipToMain(event: MouseEvent): void {
    const main = this.host.nativeElement.querySelector<HTMLElement>('main#main-content');
    if (main) {
      // The document base resolves a bare fragment against Home on subroutes.
      // Focus the shared, already-rendered landmark without changing URL/history.
      event.preventDefault();
      main.focus();
    }
  }
}
