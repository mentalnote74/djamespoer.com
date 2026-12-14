/**
 * Mutual NDA upload contract, shared by the page and the Worker.
 *
 * Template version is the date of djamespoer-mutual-nda (December 14, 2026).
 * Retention follows the record-retention notes: a signed copy is kept
 * indefinitely. retainUntil is upload time plus 11 years (2-year disclosure
 * period, 3-year confidentiality tail, and 6 years after that). That date is
 * the earliest a person may review the file. Nothing deletes it on a schedule,
 * and a legal hold blocks even that review.
 */

export const NDA_TEMPLATE_VERSION = '2026-12-14';
export const NDA_TEMPLATE_DATE_LABEL = 'December 14, 2026';
/** 10 mebibytes. The signed PDF itself, not the multipart envelope. */
export const NDA_MAX_BYTES = 10 * 1024 * 1024;
/** Room for the multipart fields around the file. */
export const NDA_MULTIPART_OVERHEAD = 64 * 1024;
export const NDA_RETENTION_YEARS = 11;
export const NDA_NAME_MAX = 120;
export const NDA_EMAIL_MAX = 254;
export const NDA_COMPANY_MAX = 160;

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d] as const;
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type NdaErrorCode =
  | 'rate_limited'
  | 'invalid_file'
  | 'too_large'
  | 'invalid_name'
  | 'invalid_email'
  | 'invalid_company'
  | 'consent_required'
  | 'turnstile_failed'
  | 'unavailable'
  | 'invalid_request';

export interface NdaSigner {
  name: string;
  email: string;
  company: string | null;
}

export interface NdaRecord {
  schemaVersion: 1;
  id: string;
  templateVersion: string;
  uploadedAt: string;
  retainUntil: string;
  /** Keep the file. retainUntil is only the earliest human review date. */
  retention: 'indefinite';
  /** While true, the file stays even if a later review would otherwise consider it. */
  legalHold: boolean;
  sha256: string;
  byteLength: number;
  signer: NdaSigner;
  objectKey: string;
}

export interface NdaReceipt {
  sha256: string;
  uploadedAt: string;
  templateVersion: string;
}

/** Content-Length above the file cap plus the multipart fields. Missing means unknown. */
export function declaredBodyTooLarge(header: string | null): boolean {
  if (!header) return false;
  const declared = Number(header);
  return Number.isFinite(declared) && declared > NDA_MAX_BYTES + NDA_MULTIPART_OVERHEAD;
}

/**
 * Offset of `%PDF-` inside the first 1024 bytes, or -1.
 * ISO 32000 allows a short preamble before the header.
 */
export function pdfMagicOffset(bytes: Uint8Array): number {
  const last = Math.min(bytes.length, 1024) - PDF_MAGIC.length;
  for (let offset = 0; offset <= last; offset++) {
    let matches = true;
    for (let index = 0; index < PDF_MAGIC.length; index++) {
      if (bytes[offset + index] !== PDF_MAGIC[index]) {
        matches = false;
        break;
      }
    }
    if (matches) return offset;
  }
  return -1;
}

/** A PDF media type, or a `.pdf` name when the browser sends a generic type. */
export function acceptedPdfType(type: string, filename: string): boolean {
  const normalized = type.split(';')[0].trim().toLowerCase();
  if (normalized === 'application/pdf' || normalized === 'application/x-pdf') return true;
  const base = filename.slice(Math.max(filename.lastIndexOf('/'), filename.lastIndexOf('\\')) + 1);
  const pdfName = base.trim().toLowerCase().endsWith('.pdf');
  return pdfName && (normalized === '' || normalized === 'application/octet-stream');
}

export function cleanLine(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max || CONTROL_CHARS.test(trimmed)) return null;
  return trimmed;
}

export function cleanEmail(value: unknown): string | null {
  const email = cleanLine(value, NDA_EMAIL_MAX);
  if (!email || !EMAIL_SHAPE.test(email)) return null;
  return email;
}

/** Empty is allowed. A value that is present but unusable is `invalid`. */
export function cleanCompany(value: unknown): string | null | 'invalid' {
  if (value == null) return null;
  if (typeof value !== 'string') return 'invalid';
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > NDA_COMPANY_MAX || CONTROL_CHARS.test(trimmed)) return 'invalid';
  return trimmed;
}

/** Upload instant plus 11 years, in UTC. A Feb 29 rolls forward with the calendar. */
export function earliestRetainUntil(uploadedAt: Date): string {
  const review = new Date(uploadedAt.getTime());
  review.setUTCFullYear(review.getUTCFullYear() + NDA_RETENTION_YEARS);
  return review.toISOString();
}

/**
 * Whether a person may start a retention review. True does not delete anything
 * and does not mean the file is safe to remove: trade secrets and disputes can
 * outlast the date. A legal hold keeps the window closed.
 */
export function retentionReviewWindowOpen(
  record: Pick<NdaRecord, 'legalHold' | 'retainUntil' | 'retention'>,
  now: Date,
): boolean {
  if (record.legalHold || record.retention !== 'indefinite') return false;
  const reviewAt = Date.parse(record.retainUntil);
  return Number.isFinite(reviewAt) && now.getTime() >= reviewAt;
}

export async function sha256Hex(bytes: BufferSource): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}
