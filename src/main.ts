import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig, applicationHomepageConfig } from './app/app.config';
import { App } from './app/app';

// Employer cards arrive as complete HTML and are recreated by Angular. Carry a
// native accordion opened before bootstrap into the interactive version.
const employerPage = document.querySelector('app-root[data-application-homepage]');
if (employerPage?.querySelector('.home-profile > details[open]'))
  document.documentElement.dataset['homeFitOpen'] = 'true';

bootstrapApplication(App, employerPage ? applicationHomepageConfig : appConfig)
  .then(() => {
    // Initial lazy navigation may finish after window.load. Let its content paint first.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => window.dispatchEvent(new Event('portfolio-ready'))),
    );
  })
  .catch((err) => console.error(err));
