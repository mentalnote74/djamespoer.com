// SCRUM-417: the shared shape of a "Refer James" request, used by the form and the server.
// Everything a referrer types is plain text. The server re-checks every limit here.

export const REFERRAL_LIMITS = {
  role: { min: 2, max: 100 },
  company: { min: 0, max: 80 },
  // One published paragraph holds at most 600 characters (application-intro.ts).
  note: { min: 40, max: 600 },
} as const;

export type ReferralField = keyof typeof REFERRAL_LIMITS;
export type ReferralStatus = 'pending' | 'approved' | 'rejected' | 'revoked';

export interface ReferralInput {
  role: string;
  company: string;
  note: string;
  /** The published card the referrer was reading, if any. The server re-validates it. */
  sourceCode: string | null;
}

export interface ReferralView {
  id: string;
  code: string;
  role: string;
  company: string | null;
  note: string;
  status: ReferralStatus;
  createdAt: number;
  /** Shown to the owner only. */
  referrer?: string;
}

export interface ReferralViewer {
  name: string;
  owner: boolean;
}

export interface MyReferralsResponse {
  viewer: ReferralViewer;
  referrals: ReferralView[];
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

/** Collapses whitespace and drops control characters. Returns null for non-text input. */
export function cleanReferralText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** The first field that is out of bounds, or null when the input is valid. */
export function invalidReferralField(input: Omit<ReferralInput, 'sourceCode'>): ReferralField | null {
  for (const field of ['role', 'company', 'note'] as const) {
    const { min, max } = REFERRAL_LIMITS[field];
    const length = input[field].length;
    if (length < min || length > max) return field;
  }
  return null;
}
