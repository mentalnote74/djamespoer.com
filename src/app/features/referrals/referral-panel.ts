import { DOCUMENT } from '@angular/common';
import { campaignCode } from '../../content/campaign-path';
import { afterNextRender, Component, computed, ElementRef, inject, Injector, input, signal, viewChild } from '@angular/core';
import { SITE_ORIGIN } from '../../content/public-pages';
import { Icon } from '../../components/icon/icon';
import { monitorSmartphoneIcon } from '../../components/icon/icons/monitor-smartphone';
import { clipboardIcon } from '../../components/icon/icons/clipboard';
import { pencilIcon } from '../../components/icon/icons/pencil';
import { sendIcon } from '../../components/icon/icons/send';
import { share2Icon } from '../../components/icon/icons/share-2';
import { trashIcon } from '../../components/icon/icons/trash';
import { PublicAnalytics } from '../../services/public-analytics';
import { ReferralsApi } from './referrals-api';
import {
  cleanReferralText, hasLegacyTag,
  invalidReferralField,
  REFERRAL_LIMITS,
  type ReferralField,
  type ReferralDelivery,
  type ReferralView,
} from './referrals-contract';

import { NetworkPanel } from './network-panel';

type Step = 'form' | 'sent';
type TextField = ReferralField;

const fieldMessages: Record<ReferralField, string> = {
  referrerName: 'Add your name.',
  referrerEmail: 'Enter your email address, like name@company.com.',
  recipientName: 'Add their name.',
  recipientEmail: 'Enter their email address, like name@company.com.',
  role: 'Name the role or team.',
  company: `Keep the company name under ${REFERRAL_LIMITS.company.max + 1} characters.`,
  note: `Add a short note, up to ${REFERRAL_LIMITS.note.max} characters.`,
};

const errorMessages: Record<string, string> = {
  rate_limited: 'You have sent several referrals recently. Please try again later.',
  unavailable: 'Referrals are unavailable right now. Please try again in a few minutes.',
};

/**
 * SCRUM-417: Publish a personalized Me card and share it by email, text or copied link.
 * The signed-in owner can review and revoke published cards.
 */
@Component({
  selector: 'app-referral-panel',
  imports: [Icon, NetworkPanel],
  templateUrl: './referral-panel.html',
  styleUrl: './referral-panel.scss',
})
export class ReferralPanel {
  /** The published card the visitor is reading; the server re-validates it. */
  readonly sourceCode = input<string | null>(null);

  private readonly document = inject(DOCUMENT);
  private readonly api = inject(ReferralsApi);
  private readonly analytics = inject(PublicAnalytics);
  private readonly injector = inject(Injector);
  private readonly heading = viewChild<ElementRef<HTMLElement>>('stepHeading');

  readonly deliveryOptions = ['email', 'text', 'copy'] as const;
  readonly delivery = signal<ReferralDelivery>('email');
  readonly copyFailed = signal(false);
  readonly icons = { text: monitorSmartphoneIcon, copy: clipboardIcon, edit: pencilIcon, send: sendIcon, share: share2Icon, revoke: trashIcon };
  readonly limits = REFERRAL_LIMITS;
  readonly step = signal<Step>('form');
  readonly fields = signal<Record<TextField, string>>({
    referrerName: '',
    referrerEmail: '',
    recipientName: '',
    recipientEmail: '',
    role: '',
    company: '',
    note: '',
  });
  readonly invalid = signal<ReferralField | null>(null);
  readonly error = signal('');
  readonly busy = signal(false);
  readonly sent = signal<ReferralView | null>(null);
  readonly owner = signal(false);
  readonly traceResult = signal('');
  readonly tracing = signal(false);
  async trace(code: string, parent?: string) {
    if (this.tracing()) return;
    if (![code, ...(parent === undefined ? [] : [parent])].every(value => /^c-[a-z0-9]{4,16}$/.test(value))) {
      this.traceResult.set('Enter the issued code beginning with c-.');
      return;
    }
    if (parent && !confirm('Permanently link job ' + code + ' to source ' + parent + '?')) return;
    this.tracing.set(true);
    try {
      const result = await fetch('/api/referrals/history/' + code, {
        credentials: 'same-origin', cache: 'no-store',
        ...(parent ? {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({parentCode:parent})} : {}),
      });
      if (!result.ok) {
        this.traceResult.set(result.status === 409 ? 'This code already has a different history.' : 'No matching record. Check the codes and your owner session.');
        return;
      }
      const data = await result.json() as {path: {label:string;code:string}[]};
      this.traceResult.set(data.path.map(step => step.label + ' (' + step.code + ')').join(' → '));
    } catch {
      this.traceResult.set('Could not read history. Try again.');
    } finally { this.tracing.set(false); }
  }
  readonly composing = signal(false);
  readonly review = signal<ReferralView[]>([]);
  readonly copied = signal(false);
  readonly canShare = signal(false);

  readonly noteLength = computed(() => (cleanReferralText(this.fields().note) ?? '').length);
  readonly fieldMessage = computed(() => {
    const field = this.invalid();
    return field ? fieldMessages[field] : '';
  });
  readonly sentLink = computed(() => {
    const referral = this.sent();
    return referral ? SITE_ORIGIN + '/' + referral.code : '';
  });

  constructor() {
    afterNextRender(() => {
      this.canShare.set(typeof navigator.share === 'function');
      this.analytics.track('refer_open', { location: 'page-content' });
      void this.loadReview();
    });
  }

  /** Only the signed-in owner gets a list back; everyone else gets the form alone. */
  private async loadReview(): Promise<void> {
    const result = await this.api.review();
    this.owner.set(result.ok);
    if (result.ok) this.review.set(result.value.referrals);
  }

  /** Moves focus to the new step's heading so keyboard and screen reader users follow along. */
  private focusStep(step: Step): void {
    this.step.set(step);
    afterNextRender(() => this.heading()?.nativeElement.focus(), { injector: this.injector });
  }

  set(field: TextField, event: Event): void {
    const value = (event.target as HTMLInputElement | HTMLTextAreaElement).value;
    this.fields.update(fields => ({ ...fields, [field]: value }));
  }

  describedBy(field: ReferralField): string | null {
    return this.invalid() === field ? 'referral-error' : null;
  }

  chooseDelivery(option: ReferralDelivery): void {
    this.delivery.set(option);
    this.invalid.set(null);
    this.error.set('');
  }

  async send(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy()) return;
    const delivery = this.delivery();
    const input = { ...this.fields() };
    if (delivery !== 'email') input.recipientEmail = '';
    const cleaned = Object.fromEntries(
      Object.entries(input).map(([key, value]) => [key, cleanReferralText(value) ?? '']),
    ) as Record<TextField, string>;
    const field = invalidReferralField({ ...cleaned, delivery });
    this.invalid.set(field);
    this.error.set('');
    if (field) {
      if (hasLegacyTag(cleaned[field])) this.error.set('Replace the old tracking link with its clean campaign link.');
      return;
    }

    this.busy.set(true);
    const result = await this.api.create({ ...input, delivery, sourceCode: campaignCode(new URL(this.document.location.href)) ?? this.sourceCode() });
    this.busy.set(false);
    if (!result.ok) {
      if (result.error === 'invalid_field' && result.field) this.invalid.set(result.field);
      else this.error.set(errorMessages[result.error] ?? errorMessages['unavailable']);
      return;
    }
    this.analytics.track('referral_created', { location: 'page-content' });
    this.sent.set(result.value.referral);
    // Keep the sender's own name and email for the next referral.
    this.fields.update(({ referrerName, referrerEmail }) => ({
      referrerName, referrerEmail, recipientName: '', recipientEmail: '', role: '', company: '', note: '',
    }));
    this.focusStep('sent');
    if (delivery === 'text') this.textLink();
    if (delivery === 'copy') await this.copyLink();
  }

  textLink(): void {
    const message = "I think James Poer would be a great fit for your team. Here's my referral: " + this.sentLink();
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    this.document.location.href = (ios ? 'sms:&body=' : 'sms:?body=') + encodeURIComponent(message);
  }

  another(): void {
    this.copyFailed.set(false);
    this.copied.set(false);
    this.focusStep('form');
  }

  async copyLink(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.sentLink());
      this.copyFailed.set(false);
      this.copied.set(true);
      this.analytics.track('referral_share', { location: 'page-content', network: 'copy' });
    } catch {
      this.copyFailed.set(true);
      this.copied.set(false);
    }
  }

  async shareLink(): Promise<void> {
    try {
      await navigator.share({ title: 'A referral for James Poer', url: this.sentLink() });
      this.analytics.track('referral_share', { location: 'page-content', network: 'native' });
    } catch {
      // The visitor closed the share sheet; nothing to do.
    }
  }

  linkFor(referral: ReferralView): string {
    return SITE_ORIGIN + '/' + referral.code;
  }

  async revoke(referral: ReferralView): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    const result = await this.api.revoke(referral.id);
    this.busy.set(false);
    if (!result.ok) {
      this.error.set('That referral changed. Refresh to see its current state.');
      return;
    }
    await this.loadReview();
  }
}
