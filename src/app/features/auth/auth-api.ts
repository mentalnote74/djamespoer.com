import { Injectable, signal } from '@angular/core';
import type {
  AuthErrorType,
  AuthPasskey,
  AuthSessionResponse,
  AuthSignInResponse,
  AuthUser,
} from './auth-contract';

export type AuthResult<T> = { ok: true; value: T } | { ok: false; error: AuthErrorType };

const KNOWN_ERRORS: readonly AuthErrorType[] = [
  'invalid_email',
  'invalid_request',
  'link_expired',
  'link_used',
  'link_invalid',
  'passkey_failed',
  'signed_out',
  'forbidden',
  'rate_limited',
  'unavailable',
];

/**
 * SCRUM-262: a hint, not a credential. It only picks the header's Sign in or Account label, so
 * pages never ask the Worker who is signed in. Every reply that knows the answer updates it.
 */
export const SIGNED_IN_HINT = 'auth.signed-in.v1';

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** The WebAuthn helper loads only when an auth page first needs it. */
const webauthn = () => import('@simplewebauthn/browser');

/**
 * SCRUM-252: the one boundary between the auth pages and the Worker's /api/auth/* routes.
 * Components never call fetch or WebAuthn themselves. The session cookie is HttpOnly, so this
 * service never sees it: the Worker is the only judge of who is signed in.
 */
@Injectable({ providedIn: 'root' })
export class AuthApi {
  /** False until `restoreHint()` runs after hydration, so prerendered HTML always says Sign in. */
  readonly signedIn = signal(false);

  restoreHint(): void {
    try {
      this.signedIn.set(storage()?.getItem(SIGNED_IN_HINT) === '1');
    } catch {
      /* Storage blocked: the header keeps saying Sign in. */
    }
  }

  private remember(signedIn: boolean): void {
    this.signedIn.set(signedIn);
    try {
      if (signedIn) storage()?.setItem(SIGNED_IN_HINT, '1');
      else storage()?.removeItem(SIGNED_IN_HINT);
    } catch {
      /* Storage blocked: the hint lasts for this page visit. */
    }
  }

  private async request<T>(path: string, body?: object): Promise<AuthResult<T>> {
    try {
      const response = await fetch(
        path,
        body === undefined
          ? { headers: { Accept: 'application/json' }, credentials: 'same-origin' }
          : {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
              credentials: 'same-origin',
              body: JSON.stringify(body),
            },
      );
      const value = (await response.json().catch(() => null)) as
        | (T & { error?: AuthErrorType })
        | null;
      if (response.ok && value) {
        // Session, sign-in, profile, sign-out and delete replies all say who is signed in now.
        if ('user' in value) this.remember(!!(value as { user: unknown }).user);
        return { ok: true, value };
      }
      const error = value?.error;
      if (error === 'signed_out') this.remember(false);
      return { ok: false, error: error && KNOWN_ERRORS.includes(error) ? error : 'unavailable' };
    } catch {
      return { ok: false, error: 'unavailable' };
    }
  }

  session(): Promise<AuthResult<AuthSessionResponse>> {
    return this.request('/api/auth/session');
  }

  /** The reply never says whether the address has an account. */
  startEmail(email: string): Promise<AuthResult<{ message: string }>> {
    return this.request('/api/auth/email/start', { email });
  }

  verifyEmail(token: string): Promise<AuthResult<AuthSignInResponse>> {
    return this.request('/api/auth/email/verify', { token });
  }

  async passkeySupport(): Promise<{ available: boolean; autofill: boolean }> {
    try {
      const { browserSupportsWebAuthn, browserSupportsWebAuthnAutofill } = await webauthn();
      const available = browserSupportsWebAuthn();
      return { available, autofill: available && (await browserSupportsWebAuthnAutofill()) };
    } catch {
      return { available: false, autofill: false };
    }
  }

  /**
   * Signs in with a passkey. `autofill` starts conditional mediation: the browser offers saved
   * passkeys in the email field's suggestions and this promise waits until one is chosen.
   * Resolves null when the visitor cancels, or when another ceremony replaces this one.
   */
  async passkeySignIn(autofill: boolean): Promise<AuthResult<AuthSignInResponse> | null> {
    const options = await this.request<object>('/api/auth/passkey/login/options', {});
    if (!options.ok) return options;
    try {
      const { startAuthentication } = await webauthn();
      const response = await startAuthentication({
        optionsJSON: options.value as Parameters<typeof startAuthentication>[0]['optionsJSON'],
        useBrowserAutofill: autofill,
      });
      return this.request('/api/auth/passkey/login/verify', { response });
    } catch {
      return null;
    }
  }

  /** Stops a waiting autofill ceremony, for example when its page closes. */
  async cancelPasskey(): Promise<void> {
    try {
      (await webauthn()).WebAuthnAbortService.cancelCeremony();
    } catch {
      /* Nothing was waiting. */
    }
  }

  /** Null when the visitor cancels the browser's passkey prompt. */
  async addPasskey(nickname: string): Promise<AuthResult<{ passkeys: AuthPasskey[] }> | null> {
    const options = await this.request<object>('/api/auth/passkey/register/options', {});
    if (!options.ok) return options;
    let response;
    try {
      const { startRegistration } = await webauthn();
      response = await startRegistration({
        optionsJSON: options.value as Parameters<typeof startRegistration>[0]['optionsJSON'],
      });
    } catch {
      return null;
    }
    return this.request('/api/auth/passkey/register/verify', { response, nickname });
  }

  renamePasskey(id: string, nickname: string): Promise<AuthResult<{ passkeys: AuthPasskey[] }>> {
    return this.request('/api/auth/passkey/rename', { id, nickname });
  }

  removePasskey(id: string): Promise<AuthResult<{ passkeys: AuthPasskey[] }>> {
    return this.request('/api/auth/passkey/remove', { id });
  }

  updateProfile(displayName: string): Promise<AuthResult<{ user: AuthUser }>> {
    return this.request('/api/auth/profile', { displayName });
  }

  signOut(everywhere: boolean): Promise<AuthResult<{ user: null }>> {
    return this.request(everywhere ? '/api/auth/sign-out-everywhere' : '/api/auth/sign-out', {});
  }

  deleteAccount(): Promise<AuthResult<{ user: null }>> {
    return this.request('/api/auth/delete-account', { confirm: 'delete' });
  }
}

/** What each failure says to the visitor. */
export const AUTH_ERROR_COPY: Record<AuthErrorType, string> = {
  invalid_email: 'Enter an email address, like name@example.com.',
  invalid_request: "That didn't work. Check what you entered and try again.",
  name_reserved: "That name is reserved for the site's owner. Choose a different display name.",
  link_expired: 'This sign-in link has expired. Links work for 15 minutes.',
  link_used: 'This sign-in link has already been used. Each link works once.',
  link_invalid: "This sign-in link isn't valid. It may have been copied incompletely.",
  passkey_failed: "That passkey couldn't be verified. Try again, or use an emailed link.",
  signed_out: "You're signed out. Sign in to continue.",
  forbidden: "That request wasn't allowed. Reload the page and try again.",
  rate_limited: 'Too many attempts. Wait a minute, then try again.',
  unavailable: "Sign-in isn't available right now. Try again in a few minutes.",
};
