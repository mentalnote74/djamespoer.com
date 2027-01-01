// SCRUM-417: the shared shape of a "Refer James" request, used by the form and the server.
// Everything a referrer types is plain text. The server re-checks every limit here.

export const REFERRAL_LIMITS = {
  referrerName: { min: 2, max: 80 },
  referrerEmail: { min: 6, max: 254 },
  recipientName: { min: 2, max: 80 },
  recipientEmail: { min: 6, max: 254 },
  role: { min: 2, max: 100 },
  company: { min: 0, max: 80 },
  // The note becomes the card's personal note: one intro string holds up to 500 characters.
  note: { min: 10, max: 500 },
} as const;

/** Opens every referral card's heading. The Worker recognizes a referral card by it. */
export const referralSubtitlePrefix = 'Referred by ';

export type ReferralField = keyof typeof REFERRAL_LIMITS;
/** `approved` means live: referrals publish on send. Older rows may still say pending or rejected. */
export type ReferralStatus = 'pending' | 'approved' | 'rejected' | 'revoked';

export type ReferralDelivery = 'email' | 'text' | 'copy';

export interface ReferralInput {
  delivery?: ReferralDelivery;
  referrerName: string;
  referrerEmail: string;
  recipientName: string;
  recipientEmail: string;
  role: string;
  company: string;
  note: string;
  /** The published card the referrer was reading, if any. The server re-validates it. */
  sourceCode: string | null;
}

export interface ReferralView {
  history?: string[];
  id: string;
  code: string;
  recipientName: string | null;
  recipientEmail: string | null;
  role: string;
  company: string | null;
  note: string;
  status: ReferralStatus;
  createdAt: number;
  /** Whether the email to the recipient went out. */
  emailed: boolean;
  /** Who sent it, as they typed it. */
  referrer: string;
  referrerEmail: string;
}

export type ReferralErrorType =
  | 'invalid_request'
  | 'invalid_field'
  | 'signed_out'
  | 'forbidden'
  | 'rate_limited'
  | 'not_found'
  | 'unavailable';

export interface ReferralError {
  error: ReferralErrorType;
  field?: ReferralField;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Collapses whitespace and drops control characters. Returns null for non-text input. */
export function cleanReferralText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Pasted legacy links must not escape through notes, greetings or email subjects. */
export function hasLegacyTag(value: string): boolean {
  return /(?:[?&]|%3f|%26)(?:amp;)?utm_[a-z0-9_]+(?:=|%3d)/i.test(value);
}

/** The first field that is out of bounds, or null when the input is valid. */
export function invalidReferralField(input: Omit<ReferralInput, 'sourceCode'>): ReferralField | null {
  const email = (input.delivery ?? 'email') === 'email';
  for (const field of ['referrerName', 'referrerEmail', 'recipientName', 'recipientEmail', 'role', 'company', 'note'] as const) {
    if (field === 'recipientEmail' && !email) continue;
    const { min, max } = REFERRAL_LIMITS[field];
    const length = input[field].length;
    if (hasLegacyTag(input[field]) || length < min || length > max) return field;
  }
  if (!EMAIL.test(input.referrerEmail)) return 'referrerEmail';
  return !email || EMAIL.test(input.recipientEmail) ? null : 'recipientEmail';
}
