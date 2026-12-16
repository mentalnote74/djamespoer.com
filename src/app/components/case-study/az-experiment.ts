import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { PollTelemetry } from '../../services/poll-telemetry';
import { PublicAnalytics } from '../../services/public-analytics';

export type AzVersion = 'A' | 'Z';
export type AzAnswer = 'clear' | 'somewhat_clear' | 'unclear';

const storageKey = 'portfolio.a-to-z.v1';

@Injectable({ providedIn: 'root' })
export class AzExperiment {
  private readonly document = inject(DOCUMENT);
  private readonly analytics = inject(PublicAnalytics);
  private readonly polls = inject(PollTelemetry);
  private readonly recorded = new Set<string>();
  private version?: AzVersion;
  private answer?: AzAnswer;

  assign(): AzVersion {
    if (!this.version) {
      const saved = this.get('variant');
      this.version = saved === 'A' || saved === 'Z' ? saved : Math.random() < 0.5 ? 'A' : 'Z';
      this.set('variant', this.version);
    }
    this.recordOnce('assignment', 'az_test_assigned', this.version);
    return this.version;
  }

  viewed(version: AzVersion): void {
    this.analytics.track('az_variant_view', { location: 'page-content', revision: '1', variant: version });
  }

  seen(version: AzVersion): void {
    this.recordOnce('exposure', 'az_poll_exposure', version);
    const key = 'first-party-exposure';
    if (!this.recorded.has(key) && !this.get(key) && this.polls.send(this.pollEvent(version, ''))) {
      this.recorded.add(key);
      this.set(key, '1');
    }
  }

  hasAnswered(): boolean {
    return !!(this.answer ?? this.get('answer'));
  }

  respond(version: AzVersion, answer: AzAnswer): boolean {
    if (this.hasAnswered()) return false;
    this.seen(version);
    this.polls.send(this.pollEvent(version, answer));
    this.answer = answer;
    this.set('answer', answer);
    this.analytics.track('az_poll_answer', { ...this.context(version), answer_id: answer });
    return true;
  }

  private recordOnce(key: string, event: 'az_test_assigned' | 'az_poll_exposure', version: AzVersion): void {
    if (this.recorded.has(key) || this.get(key)) return;
    if (!this.analytics.track(event, this.context(version))) return;
    this.recorded.add(key);
    this.set(key, '1');
  }

  private pollEvent(version: AzVersion, option: string) {
    return { poll: 'az-clarity', revision: '1', page: '/a-z',
      placement: version === 'A' ? 'early' : 'late', question: 'clarity', option };
  }

  private context(version: AzVersion) {
    return { location: 'page-content' as const, revision: '1', variant: version, question_id: 'clarity' };
  }

  private get(key: string): string | null {
    try {
      return this.document.defaultView?.localStorage.getItem(storageKey + '.' + key) ?? null;
    } catch {
      return null;
    }
  }

  private set(key: string, value: string): void {
    try {
      this.document.defaultView?.localStorage.setItem(storageKey + '.' + key, value);
    } catch {
      // The current visit still works when storage is unavailable.
    }
  }
}
