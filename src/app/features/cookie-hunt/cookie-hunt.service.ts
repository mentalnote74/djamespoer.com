import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, afterNextRender, computed, inject, signal } from '@angular/core';
import { yieldToMain } from '../../yield-to-main';
import { COOKIE_TRAIL, COOKIE_FLAVORS, CookieStop } from './cookie-trail';
import { DanceReward } from './rigby-dances';
import { Subject } from 'rxjs';

import { PublicAnalytics } from '../../services/public-analytics';

const KEY = 'rigby.cookie-jar.v1';
export function decodeJar(value: string | null): string[] {
  try {
    const parsed: unknown = JSON.parse(value ?? 'null');
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !('version' in parsed) ||
      parsed.version !== 1 ||
      !('collected' in parsed) ||
      !Array.isArray(parsed.collected)
    )
      return [];
    const ids = parsed.collected;
    return COOKIE_TRAIL.filter((stop) => ids.includes(stop.id)).map((stop) => stop.id);
  } catch {
    return [];
  }
}
@Injectable({ providedIn: 'root' })
export class CookieHuntService {
  private readonly document = inject(DOCUMENT);
  private readonly analytics = inject(PublicAnalytics);
  private readonly fed = new Set<string>();
  readonly stops = COOKIE_TRAIL;
  readonly flavors = COOKIE_FLAVORS;
  readonly collected = signal<readonly string[]>([]);
  readonly total = COOKIE_TRAIL.length;
  readonly count = computed(() => this.collected().length);
  readonly next = computed(() => COOKIE_TRAIL.find((stop) => !this.has(stop.id)));
  readonly announcement = signal('');
  readonly saved = signal(true);
  readonly resetVersion = signal(0);
  readonly pendingDance = signal<DanceReward | null>(null);
  private rewardToken = 0;
  private readonly collectedStop = new Subject<CookieStop>();
  readonly collections = this.collectedStop.asObservable();
  constructor() {
    const destroy = inject(DestroyRef);
    let gone = false;
    destroy.onDestroy(() => {
      gone = true;
    });
    afterNextRender(() => {
      // Restoring the jar is not needed for the first paint or the first key.
      void yieldToMain().then(() => {
        if (gone) return;
        try {
          this.collected.set(decodeJar(this.document.defaultView?.localStorage.getItem(KEY) ?? null));
        } catch {
          this.saved.set(false);
        }
      });
    });
  }
  has(id: string): boolean {
    return this.collected().includes(id);
  }
  collect(id: string): boolean {
    const stop = COOKIE_TRAIL.find((item) => item.id === id);
    if (!stop || this.has(id)) return false;
    this.collected.update((items) => [...items, id]);
    this.persist();
    this.announcement.set(
      `${COOKIE_FLAVORS[stop.flavor]} collected. ${this.count()} of ${this.total} cookies in your jar.${this.next() ? '' : ' You found them all! Rigby is delighted.'}`,
    );
    this.analytics.track('rigby_cookie', {
      location: 'rigby',
      action: 'collected',
      cookie_id: stop.id,
      cookie_flavor: stop.flavor,
    });
    this.pendingDance.set({ id: stop.id, flavor: stop.flavor, token: ++this.rewardToken });
    this.collectedStop.next(stop);
    return true;
  }
  dismissDance(token: number): void {
    if (this.pendingDance()?.token === token) this.pendingDance.set(null);
  }
  fedCookie(id: string): void {
    const stop = COOKIE_TRAIL.find((item) => item.id === id);
    if (!stop || !this.has(id) || this.fed.has(id)) return;
    this.fed.add(id);
    this.analytics.track('rigby_cookie', {
      location: 'rigby',
      action: 'fed',
      cookie_id: stop.id,
      cookie_flavor: stop.flavor,
    });
  }
  restart(): void {
    this.fed.clear();
    this.pendingDance.set(null);
    this.collected.set([]);
    this.persist();
    this.resetVersion.update((value) => value + 1);
    this.announcement.set(
      'Cookie hunt restarted. Your jar is empty and all hidden cookies are back.',
    );
  }
  private persist(): void {
    try {
      const storage = this.document.defaultView?.localStorage;
      const value = JSON.stringify({ version: 1, collected: this.collected() });
      storage?.setItem(KEY, value);
      this.saved.set(storage?.getItem(KEY) === value);
    } catch {
      this.saved.set(false);
    }
  }
  href(stop: CookieStop): string {
    return stop.path + '#hidden-cookie-' + stop.id;
  }
}
