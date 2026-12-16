import { DOCUMENT } from '@angular/common';
import { inject, Injectable } from '@angular/core';
import { pollEventsPath, type PollEvent } from '../content/polls';
import { analyticsConsent, INTERNAL_BROWSER_KEY } from './analytics-preferences';

@Injectable({ providedIn: 'root' })
export class PollTelemetry {
  private readonly document = inject(DOCUMENT);

  send(event: PollEvent): boolean {
    try {
      const view = this.document.defaultView;
      if (!view || !['djamespoer.com', 'www.djamespoer.com'].includes(view.location.hostname) ||
          view.localStorage.getItem(INTERNAL_BROWSER_KEY) === '1' || !analyticsConsent(this.document)) {
        return false;
      }
      void view.fetch(pollEventsPath, {
        method: 'POST',
        credentials: 'omit',
        keepalive: true,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(event),
      }).catch(() => {});
      return true;
    } catch {
      return false;
    }
  }
}
