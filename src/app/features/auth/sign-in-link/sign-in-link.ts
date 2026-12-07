import { DOCUMENT } from '@angular/common';
import { Component, ElementRef, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { Icon } from '../../../components/icon/icon';
import { sendIcon } from '../../../components/icon/icons/send';
import { logInIcon } from '../../../components/icon/icons/log-in';
import { Router, RouterLink } from '@angular/router';
import { PublicAnalytics } from '../../../services/public-analytics';
import { AUTH_ERROR_COPY, AuthApi } from '../auth-api';
import { LINK_TOKEN_PARAM, type AuthErrorType } from '../auth-contract';

type View = 'ready' | 'missing' | 'failed';

/**
 * SCRUM-252 `/sign-in/link`: where an emailed link lands. Opening the page does nothing; the
 * Sign in button POSTs the token, so an email scanner that follows the link can't use it up.
 * The token arrives in the URL fragment, which no server or analytics hit ever sees, and is
 * cleared from the address bar as soon as the page reads it.
 */
@Component({
  selector: 'app-sign-in-link',
  imports: [Icon, RouterLink],
  templateUrl: './sign-in-link.html',
  styleUrl: './sign-in-link.scss',
})
export class SignInLink {
  protected readonly icons = { send: sendIcon, logIn: logInIcon };
  private readonly document = inject(DOCUMENT);
  private readonly api = inject(AuthApi);
  private readonly router = inject(Router);
  private readonly analytics = inject(PublicAnalytics);
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');
  private token: string | null = null;

  readonly view = signal<View>('ready');
  readonly error = signal<AuthErrorType | null>(null);
  readonly busy = signal(false);
  readonly status = signal('');
  readonly errorCopy = AUTH_ERROR_COPY;

  constructor() {
    afterNextRender(() => {
      const window = this.document.defaultView;
      const hash = new URLSearchParams(this.document.location.hash.slice(1));
      this.token = hash.get(LINK_TOKEN_PARAM);
      if (this.document.location.hash)
        window?.history.replaceState(window.history.state, '', this.document.location.pathname);
      if (!this.token) this.view.set('missing');
    });
  }

  async signIn(): Promise<void> {
    if (this.busy() || !this.token) return;
    this.busy.set(true);
    this.status.set('Signing you in…');
    const result = await this.api.verifyEmail(this.token);
    this.busy.set(false);
    this.status.set('');
    if (!result.ok) {
      this.error.set(result.error);
      // An expired, used or invalid link can't work again; other failures may be retried.
      if (['link_expired', 'link_used', 'link_invalid'].includes(result.error)) {
        this.token = null;
        this.view.set('failed');
        setTimeout(() => this.heading()?.nativeElement.focus());
      }
      return;
    }
    this.analytics.track(result.value.created ? 'sign_up' : 'sign_in', {
      location: 'page-content',
      method: 'email',
    });
    // The account page offers "Add a passkey for next time" after an emailed sign-in.
    void this.router.navigateByUrl('/account', { state: { welcome: true } });
  }
}
