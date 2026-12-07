import { provideClientHydration } from '@angular/platform-browser';
import { isPlatformBrowser } from '@angular/common';
import { PublicAnalytics } from './services/public-analytics';
import { ThemeState } from './services/theme-state';
import { yieldToMain } from './yield-to-main';
import {
  ApplicationConfig,
  inject,
  PLATFORM_ID,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import {
  provideRouter,
  TitleStrategy,
  withComponentInputBinding,
  withNavigationErrorHandler,
} from '@angular/router';
import { ModuleRecovery } from './services/module-recovery';
import { routes } from './app.routes';
import { PageMetadataStrategy } from './services/page-metadata-strategy';

export const appConfig: ApplicationConfig = {
  providers: [
    provideAppInitializer(async () => {
      inject(ThemeState);
      // Register analytics before the first navigation. The yield is a macrotask,
      // so hydrating the page is not in the same task as this setup. inject()
      // cannot run after the await.
      inject(PublicAnalytics);
      if (isPlatformBrowser(inject(PLATFORM_ID))) await yieldToMain();
    }),
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(),
    provideClientHydration(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withNavigationErrorHandler((error) => inject(ModuleRecovery).navigationFailed(error)),
    ),
    { provide: TitleStrategy, useExisting: PageMetadataStrategy },
  ],
};
