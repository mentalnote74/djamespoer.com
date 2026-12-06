// SCRUM-252: the shapes the auth pages and the Worker's /api/auth/* routes agree on.
// Design: SCRUM-251. Shared by both sides, so it holds only types and plain constants.

export type AuthRole = 'member' | 'owner';
export type SignInMethod = 'passkey' | 'email';

/** Why a request failed. The client turns each code into its own copy. */
export type AuthErrorType =
  | 'invalid_email'
  | 'invalid_request'
  | 'name_reserved'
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

// Look-alike letters from other scripts, folded to the Latin letter they imitate.
const CONFUSABLES: Record<string, string> = {
  а: 'a', в: 'b', е: 'e', ё: 'e', к: 'k', м: 'm', н: 'h', о: 'o', р: 'p', с: 'c', т: 't',
  у: 'y', х: 'x', і: 'i', ј: 'j', ѕ: 's', ԁ: 'd', ԛ: 'q', ԝ: 'w', α: 'a', β: 'b', ε: 'e',
  η: 'n', ι: 'i', κ: 'k', μ: 'u', ν: 'v', ο: 'o', ρ: 'p', τ: 't', υ: 'u', χ: 'x',
  '0': 'o', '1': 'l', '3': 'e', '5': 's', '|': 'l',
};

/**
 * SCRUM-273: a display name reduced to what a reader sees, for spotting impersonation:
 * compatibility forms, case, accents, look-alike letters, spaces and punctuation all fold away.
 */
export function nameKey(value: string): string {
  return [...value.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '')]
    .map((letter) => CONFUSABLES[letter] ?? letter)
    .join('')
    .replace(/[^\p{L}\p{N}]/gu, '')
    .replace(/rn/g, 'm')
    .replace(/i/g, 'l');
}

/**
 * SCRUM-273: true when a member's display name reads as the owner's. Catches the full name
 * anywhere in it ("D. James Poer, official") and the name without its leading initials.
 */
export function impersonatesOwner(name: string, ownerName: string): boolean {
  const candidate = nameKey(name);
  const words = ownerName.split(/\s+/).filter((word) => nameKey(word).length > 1);
  return [nameKey(ownerName), nameKey(words.join(' '))].some(
    (reserved) => reserved.length > 3 && candidate.includes(reserved),
  );
}

/** Collapses whitespace and drops control characters; null when empty or too long. */
export function cleanLabel(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const label = value.replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g, ' ').trim();
  return label && [...label].length <= max ? label : null;
}
