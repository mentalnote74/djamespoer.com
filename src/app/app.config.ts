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
  withEnabledBlockingInitialNavigation,
  withNavigationErrorHandler,
} from '@angular/router';
import { ModuleRecovery } from './services/module-recovery';
import { routes } from './app.routes';
import { PageMetadataStrategy } from './services/page-metadata-strategy';

function createAppConfig(isEmployerPage: boolean): ApplicationConfig {
  return {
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
      ...(isEmployerPage ? [] : [provideClientHydration()]),
      provideRouter(
        routes,
        withComponentInputBinding(),
        ...(isEmployerPage ? [withEnabledBlockingInitialNavigation()] : []),
        withNavigationErrorHandler((error) => inject(ModuleRecovery).navigationFailed(error)),
      ),
      { provide: TitleStrategy, useExisting: PageMetadataStrategy },
    ],
  };
}

export const applicationHomepageConfig = createAppConfig(true);
export const appConfig = createAppConfig(false);
