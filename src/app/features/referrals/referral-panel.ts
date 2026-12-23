import { afterNextRender, Component, computed, ElementRef, inject, Injector, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SITE_ORIGIN } from '../../content/public-pages';
import { Icon } from '../../components/icon/icon';
import { checkIcon } from '../../components/icon/icons/check';
import { clipboardIcon } from '../../components/icon/icons/clipboard';
import { logInIcon } from '../../components/icon/icons/log-in';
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
  type ReferralView,
  type ReferralViewer,
} from './referrals-contract';

type Step = 'loading' | 'signed-out' | 'form' | 'preview' | 'sent' | 'failed';

const fieldMessages: Record<ReferralField, string> = {
  recipientName: `Write their name, in ${REFERRAL_LIMITS.recipientName.min} to ${REFERRAL_LIMITS.recipientName.max} characters.`,
  recipientEmail: 'Enter their email address, like name@company.com.',
  role: `Name the role or team, in ${REFERRAL_LIMITS.role.min} to ${REFERRAL_LIMITS.role.max} characters.`,
  company: `Keep the company name under ${REFERRAL_LIMITS.company.max + 1} characters.`,
  note: `Write your note in your own words, ${REFERRAL_LIMITS.note.min} to ${REFERRAL_LIMITS.note.max} characters.`,
};

const errorMessages: Record<string, string> = {
  rate_limited: 'You have sent several referrals recently. Please try again later.',
  signed_out: 'Your session ended. Sign in again to send this referral.',
  invalid_request: 'That referral could not be sent. Check the fields and try again.',
  unavailable: 'Referrals are unavailable right now. Please try again in a few minutes.',
};

/**
 * SCRUM-417: "Refer James". A signed-in visitor who knows a better fit writes a note to the
 * person they're referring James to, previews it, and sends it. The recipient gets the note by
 * email, and their private link shows James's Me card with the note as its personal note. No
 * one approves it first. The owner sees who sent each one here and can revoke a card.
 */
@Component({
  selector: 'app-referral-panel',
  imports: [Icon, RouterLink],
  templateUrl: './referral-panel.html',
  styleUrl: './referral-panel.scss',
})
export class ReferralPanel {
  /** The published card the visitor is reading; the server re-validates it. */
  readonly sourceCode = input<string | null>(null);
  /** Where sign-in returns to. */
  readonly returnPath = input('/');

  private readonly api = inject(ReferralsApi);
  private readonly analytics = inject(PublicAnalytics);
  private readonly injector = inject(Injector);
  private readonly heading = viewChild<ElementRef<HTMLElement>>('stepHeading');

  readonly icons = { check: checkIcon, copy: clipboardIcon, edit: pencilIcon, send: sendIcon, share: share2Icon, signIn: logInIcon, revoke: trashIcon };
  readonly limits = REFERRAL_LIMITS;
  readonly step = signal<Step>('loading');
  readonly viewer = signal<ReferralViewer | null>(null);
  readonly recipientName = signal('');
  readonly recipientEmail = signal('');
  readonly role = signal('');
  readonly company = signal('');
  readonly note = signal('');
  readonly invalid = signal<ReferralField | null>(null);
  readonly error = signal('');
  readonly busy = signal(false);
  readonly sent = signal<ReferralView | null>(null);
  readonly mine = signal<ReferralView[]>([]);
  readonly review = signal<ReferralView[]>([]);
  readonly copied = signal(false);
  readonly canShare = signal(false);

  readonly noteLength = computed(() => (cleanReferralText(this.note()) ?? '').length);
  readonly fieldMessage = computed(() => {
    const field = this.invalid();
    return field ? fieldMessages[field] : '';
  });
  readonly forLine = computed(() => {
    const company = cleanReferralText(this.company());
    return 'For: ' + cleanReferralText(this.role()) + (company ? ' at ' + company : '');
  });
  readonly sentLink = computed(() => {
    const referral = this.sent();
    return referral ? SITE_ORIGIN + '/' + referral.code : '';
  });

  constructor() {
    afterNextRender(() => {
      this.canShare.set(typeof navigator.share === 'function');
      this.analytics.track('refer_open', { location: 'page-content' });
      void this.load();
    });
  }

  private async load(): Promise<void> {
    const result = await this.api.mine();
    if (!result.ok) {
      this.step.set(result.error === 'signed_out' ? 'signed-out' : 'failed');
      return;
    }
    this.viewer.set(result.value.viewer);
    this.mine.set(result.value.referrals);
    this.step.set('form');
    if (result.value.viewer.owner) await this.loadReview();
  }

  private async loadReview(): Promise<void> {
    const result = await this.api.review();
    if (result.ok) this.review.set(result.value.referrals);
  }

  /** Moves focus to the new step's heading so keyboard and screen reader users follow along. */
  private focusStep(step: Step): void {
    this.step.set(step);
    afterNextRender(() => this.heading()?.nativeElement.focus(), { injector: this.injector });
  }

  preview(event: Event): void {
    event.preventDefault();
    const fields = {
      recipientName: cleanReferralText(this.recipientName()) ?? '',
      recipientEmail: cleanReferralText(this.recipientEmail()) ?? '',
      role: cleanReferralText(this.role()) ?? '',
      company: cleanReferralText(this.company()) ?? '',
      note: cleanReferralText(this.note()) ?? '',
    };
    const field = invalidReferralField(fields);
    this.invalid.set(field);
    this.error.set('');
    if (field) return;
    this.focusStep('preview');
  }

  edit(): void {
    this.focusStep('form');
  }

  async submit(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    const result = await this.api.create({
      recipientName: this.recipientName(),
      recipientEmail: this.recipientEmail(),
      role: this.role(),
      company: this.company(),
      note: this.note(),
      sourceCode: this.sourceCode(),
    });
    this.busy.set(false);
    if (!result.ok) {
      if (result.error === 'invalid_field' && result.field) {
        this.invalid.set(result.field);
        this.focusStep('form');
      } else {
        this.error.set(errorMessages[result.error] ?? errorMessages['unavailable']);
      }
      return;
    }
    this.analytics.track('referral_created', { location: 'page-content' });
    this.sent.set(result.value.referral);
    this.mine.update(list => [result.value.referral, ...list]);
    this.recipientName.set('');
    this.recipientEmail.set('');
    this.role.set('');
    this.company.set('');
    this.note.set('');
    this.focusStep('sent');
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
      const referral = this.sent();
      await navigator.share({
        title: 'A referral for James Poer',
        text: referral ? 'Hi ' + referral.recipientName + ', ' + referral.note : undefined,
        url: this.sentLink(),
      });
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
      this.error.set(errorMessages[result.error] ?? 'That referral changed. Refresh to see its current state.');
      return;
    }
    await this.loadReview();
  }
}
