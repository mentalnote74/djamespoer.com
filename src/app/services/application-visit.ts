import { campaignCode } from '../content/campaign-path';

const storageKey = 'portfolio.application-visit.v1';
const timeout = 30 * 60 * 1000;
type Visit = { code: string; key: string; id: string; last: number };

/** Only called after consent and INTERNAL checks. A fresh untagged landing
 * never inherits an application, even if the tab was previously used for one. */
export class ApplicationVisit {
  private current?: Visit;

  static forget(view: Window | null): void {
    try {
      view?.sessionStorage.removeItem(storageKey);
    } catch { /* Storage is unavailable. */ }
  }

  navigate(view: Window, url: URL, verifiedKey?: string | null): void {
    const code = campaignCode(url);
    if (!code) return; // Keep the in-memory context during ordinary SPA navigation.
    let previous = this.current;
    if (!previous) {
      try {
        previous = JSON.parse(view.sessionStorage.getItem(storageKey) ?? 'null');
      } catch { /* Storage may be disabled. */ }
    }
    this.current = undefined;
    const now = Date.now();
    const landing = url.pathname.startsWith('/c-');
    const savedKey = previous?.code === code ? previous.key : null;
    // A card landing must be verified each time. An inner page may continue the tab's own visit.
    const key = landing ? verifiedKey : verifiedKey ?? savedKey;
    if (typeof key !== 'string' || !/^[a-f0-9]{24}$/.test(key)) return;
    const resume = previous?.code === code && previous.key === key &&
      typeof previous.id === 'string' && /^[a-f0-9]{24}$/.test(previous.id) && Number.isFinite(previous.last) &&
      now >= previous.last && now - previous.last < timeout;
    this.current = resume ? previous : { code, key, id: this.newId(), last: now };
  }

  private newId(): string {
    return crypto.randomUUID().replaceAll('-', '').slice(0, 24);
  }

  /** Synthetic GA location only. Never change the address bar, links or referrer. */
  location(view: Window, page: string, entry = false, onRotate?: (location: string) => void): string {
    const visit = this.current;
    if (!visit) return page;
    const now = Date.now();
    const expired = now - visit.last >= timeout;
    if (expired) visit.id = this.newId();
    visit.last = now;
    try {
      view.sessionStorage.setItem(storageKey, JSON.stringify(visit));
    } catch { /* Continue in this document only. */ }
    const url = new URL(page);
    url.searchParams.set('app_ref', visit.key);
    url.searchParams.set('app_visit', visit.id);
    if (expired) onRotate?.(url.href);
    if (entry) {
      if (!url.searchParams.has('utm_source')) url.searchParams.set('utm_source', 'portfolio');
      if (!url.searchParams.has('utm_medium')) url.searchParams.set('utm_medium', 'application');
      url.searchParams.set('utm_campaign', 'job-search');
      url.searchParams.set('utm_content', visit.key);
    }
    return url.href;
  }
}
