import { afterNextRender, Component, computed, ElementRef, inject, Injector, input, signal, viewChild } from '@angular/core';
import { SITE_ORIGIN } from '../../content/public-pages';
import { Icon } from '../../components/icon/icon';
import { clipboardIcon } from '../../components/icon/icons/clipboard';
import { pencilIcon } from '../../components/icon/icons/pencil';
import { sendIcon } from '../../components/icon/icons/send';
import { share2Icon } from '../../components/icon/icons/share-2';
import { trashIcon } from '../../components/icon/icons/trash';
import { PublicAnalytics } from '../../services/public-analytics';
import { ReferralsApi } from './referrals-api';
import {
  cleanReferralText,
  invalidReferralField,
  REFERRAL_LIMITS,
  type ReferralField,
  type ReferralInput,
  type ReferralView,
} from './referrals-contract';

import { NetworkPanel } from './network-panel';

type Step = 'form' | 'sent';
type TextField = Exclude<keyof ReferralInput, 'sourceCode'>;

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
 * SCRUM-417: "Refer James". Anyone who knows a better fit writes a note to the person they're
 * referring James to and sends it. The recipient gets the note by email, and their private link
 * shows James's Me card with the note as its personal note. When the owner is signed in, the
 * panel also lists sent referrals so he can revoke a card.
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

  private readonly api = inject(ReferralsApi);
  private readonly analytics = inject(PublicAnalytics);
  private readonly injector = inject(Injector);
  private readonly heading = viewChild<ElementRef<HTMLElement>>('stepHeading');

  readonly icons = { copy: clipboardIcon, edit: pencilIcon, send: sendIcon, share: share2Icon, revoke: trashIcon };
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

  async send(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy()) return;
    const input = this.fields();
    const cleaned = Object.fromEntries(
      Object.entries(input).map(([key, value]) => [key, cleanReferralText(value) ?? '']),
    ) as Record<TextField, string>;
    const field = invalidReferralField(cleaned);
    this.invalid.set(field);
    this.error.set('');
    if (field) return;

    this.busy.set(true);
    const result = await this.api.create({ ...input, sourceCode: this.sourceCode() });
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
  }

  another(): void {
    this.copied.set(false);
    this.focusStep('form');
  }

  async copyLink(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.sentLink());
      this.copied.set(true);
      this.analytics.track('referral_share', { location: 'page-content', network: 'copy' });
    } catch {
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
