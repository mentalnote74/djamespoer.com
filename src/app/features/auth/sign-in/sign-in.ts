import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { Icon } from '../../../components/icon/icon';
import { mailIcon } from '../../../components/icon/icons/mail';
import { arrowRightIcon } from '../../../components/icon/icons/arrow-right';
import { keyRoundIcon } from '../../../components/icon/icons/key-round';
import { Router, RouterLink } from '@angular/router';
import { PublicAnalytics } from '../../../services/public-analytics';
import { AUTH_ERROR_COPY, AuthApi } from '../auth-api';
import { LINK_SENT_MESSAGE, normalEmail, type AuthSignInResponse } from '../auth-contract';

/** Only a same-site path, never another origin or a protocol-relative URL. */
export function safeNext(next: string | undefined): string {
  return next && /^\/(?!\/)[^\\\s]*$/.test(next) && !next.startsWith('/sign-in')
    ? next
    : '/account';
}

/**
 * SCRUM-252 `/sign-in`: an email field that also offers saved passkeys (conditional mediation
 * through `autocomplete="email webauthn"`), a Continue button that emails a one-time link, and a
 * passkey button for browsers whose autofill doesn't list passkeys.
 */
@Component({
  selector: 'app-sign-in',
  imports: [Icon, RouterLink],
  templateUrl: './sign-in.html',
  styleUrl: './sign-in.scss',
})
export class SignIn {
  protected readonly icons = { mail: mailIcon, arrowRight: arrowRightIcon, keyRound: keyRoundIcon };
  private readonly api = inject(AuthApi);
  private readonly router = inject(Router);
  private readonly analytics = inject(PublicAnalytics);
  private readonly sentHeading = viewChild<ElementRef<HTMLElement>>('sentHeading');

  /** Where to go after signing in, bound from `?next=`. */
  readonly next = input<string>();

  readonly email = signal('');
  readonly error = signal<string | null>(null);
  readonly status = signal('');
  readonly busy = signal(false);
  readonly sent = signal(false);
  /** Shown from the first paint (nearly every browser has passkeys); removed only if not. */
  readonly passkeys = signal(true);
  readonly signedInAs = signal<string | null>(null);
  readonly sentMessage = LINK_SENT_MESSAGE;

  constructor() {
    inject(DestroyRef).onDestroy(() => void this.api.cancelPasskey());
    afterNextRender(async () => {
      const session = await this.api.session();
      if (session.ok && session.value.user) this.signedInAs.set(session.value.user.displayName);
      const support = await this.api.passkeySupport();
      this.passkeys.set(support.available);
      if (support.autofill) void this.passkey(true);
    });
  }

  async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy()) return;
    const email = normalEmail(this.email());
    if (!email) {
      this.error.set(AUTH_ERROR_COPY.invalid_email);
      return;
    }
    this.error.set(null);
    this.busy.set(true);
    this.status.set('Sending your link…');
    const result = await this.api.startEmail(email);
    this.busy.set(false);
    this.status.set('');
    if (!result.ok) {
      this.error.set(AUTH_ERROR_COPY[result.error]);
      return;
    }
    this.sent.set(true);
    // The heading takes focus after it renders, so screen readers start at the news.
    setTimeout(() => this.sentHeading()?.nativeElement.focus());
  }

  /** `autofill` waits quietly for a passkey chosen from the email field's suggestions. */
  async passkey(autofill = false): Promise<void> {
    if (!autofill) {
      this.error.set(null);
      this.status.set('Waiting for your passkey…');
    }
    const result = await this.api.passkeySignIn(autofill);
    if (!autofill) this.status.set('');
    if (!result) return;
    if (!result.ok) {
      this.error.set(AUTH_ERROR_COPY[result.error]);
      return;
    }
    this.signedIn(result.value);
  }

  again(): void {
    this.sent.set(false);
  }

  private signedIn(result: AuthSignInResponse): void {
    this.analytics.track(result.created ? 'sign_up' : 'sign_in', {
      location: 'page-content',
      method: result.method,
    });
    void this.router.navigateByUrl(safeNext(this.next()));
  }
}
