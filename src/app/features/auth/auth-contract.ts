// SCRUM-252: the shapes the auth pages and the Worker's /api/auth/* routes agree on.
// Design: SCRUM-251. Shared by both sides, so it holds only types and plain constants.

export type AuthRole = 'member' | 'owner';
export type SignInMethod = 'passkey' | 'email';

/** Why a request failed. The client turns each code into its own copy. */
export type AuthErrorType =
  | 'invalid_email'
  | 'invalid_request'
  | 'link_expired'
  | 'link_used'
  | 'link_invalid'
  | 'passkey_failed'
  | 'signed_out'
  | 'forbidden'
  | 'rate_limited'
  | 'unavailable';

export interface AuthPasskey {
  id: string;
  nickname: string;
  createdAt: number;
  lastUsedAt: number | null;
}

export interface AuthUser {
  displayName: string;
  email: string;
  role: AuthRole;
}

/** GET /api/auth/session */
export interface AuthSessionResponse {
  user: AuthUser | null;
  passkeys?: AuthPasskey[];
}

/** POST /api/auth/email/verify and /api/auth/passkey/login/verify */
export interface AuthSignInResponse {
  user: AuthUser;
  /** True when this sign-in created the account (GA `sign_up`, not `sign_in`). */
  created: boolean;
  method: SignInMethod;
}

export const DISPLAY_NAME_MAX = 50;
export const PASSKEY_NICKNAME_MAX = 40;
export const EMAIL_MAX = 254;
/** The display name a new account starts with, until its owner chooses one. */
export const DEFAULT_DISPLAY_NAME = 'New member';
/** The emailed link carries its token in the fragment, which never reaches a server or log. */
export const LINK_TOKEN_PARAM = 'token';

/** The same reply whether or not an account exists, so accounts can't be discovered. */
export const LINK_SENT_MESSAGE = 'If that address can sign in, a link is on its way.';

/** Trimmed, lowercased, and shaped like an address; null otherwise. */
export function normalEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return email.length <= EMAIL_MAX && /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}$/.test(email)
    ? email
    : null;
}

/** Collapses whitespace and drops control characters; null when empty or too long. */
export function cleanLabel(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const label = value.replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g, ' ').trim();
  return label && [...label].length <= max ? label : null;
}
