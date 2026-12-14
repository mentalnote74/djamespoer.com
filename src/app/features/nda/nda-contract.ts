// Shared by the /nda page and the Worker that stores signed copies.
// Field rules and the template identity live here so the two sides cannot drift.

/** Blank mutual NDA published with this page. Bump the version and the hash together. */
export const NDA_TEMPLATE_VERSION = '2026-12-14';
/** SHA-256 of public/assets/nda/djamespoer-mutual-nda.pdf. A server test reads that file. */
export const NDA_TEMPLATE_SHA256 =
  '2ce397162b5ee4b34a5af021d08e80cafbc16f23ee4ff4957c7311da751bb594';

export const NDA_MAX_BYTES = 10 * 1024 * 1024;
/** Room for the PDF plus the multipart fields and the Turnstile token. */
export const NDA_MAX_BODY_BYTES = NDA_MAX_BYTES + 256 * 1024;

export const NDA_NAME_MAX = 120;
export const NDA_COMPANY_MAX = 160;

export const NDA_PDF_PATH = '/assets/nda/djamespoer-mutual-nda.pdf';
export const NDA_DOCX_PATH = '/assets/nda/djamespoer-mutual-nda.docx';

/** Sent to Turnstile at render time and required back from siteverify. */
export const NDA_TURNSTILE_ACTION = 'nda-upload';

/**
 * 2-year disclosure period + 3-year confidentiality tail + 6 years after obligations end.
 * Trade-secret duties can last longer, so this date is a floor. Nothing is deleted on it.
 */
export const NDA_RETENTION_YEARS = 11;

export type NdaErrorCode =
  | 'invalid_request'
  | 'invalid_name'
  | 'invalid_email'
  | 'invalid_company'
  | 'invalid_pdf'
  | 'too_large'
  | 'consent_required'
  | 'verification_failed'
  | 'rate_limited'
  | 'unavailable';

/** What the uploader sees. No record id and no storage address. */
export interface NdaReceipt {
  sha256: string;
  uploadedAt: string;
  retainUntil: string;
}

export interface NdaConfig {
  sitekey: string;
  templateVersion: string;
  maxBytes: number;
}

export interface NdaRecord {
  schemaVersion: 1;
  id: string;
  signerName: string;
  signerEmail: string;
  company: string | null;
  uploadedAt: string;
  country: string | null;
  templateVersion: string;
  templateSha256: string;
  sha256: string;
  retainUntil: string;
  legalHold: boolean;
  legalHoldAt: string | null;
  legalHoldReleasedAt: string | null;
  bytes: number;
  notified: boolean;
}

const RECORD_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Calendar date `years` after `instant`, in UTC. February 29 rolls forward when the later year has no 29th. */
export function retainUntilDate(instant: Date, years = NDA_RETENTION_YEARS): string {
  const shifted = new Date(
    Date.UTC(instant.getUTCFullYear() + years, instant.getUTCMonth(), instant.getUTCDate()),
  );
  return shifted.toISOString().slice(0, 10);
}

/** A stored YYYY-MM-DD or ISO timestamp, shown as a UTC calendar day. */
export function formatNdaDay(iso: string): string {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number);
  if (!year || !month || !day) return iso.slice(0, 10);
  return new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, month - 1, day)),
  );
}

/**
 * PDF magic bytes: `%PDF-` at the start of the file, after optional whitespace.
 * A mention of that string later in an HTML or ZIP file does not count.
 */
export function pdfMagicAt(bytes: Uint8Array): boolean {
  let i = 0;
  while (
    i < bytes.length &&
    i < 1024 &&
    (bytes[i] === 0x20 || bytes[i] === 0x09 || bytes[i] === 0x0a || bytes[i] === 0x0d)
  )
    i++;
  return (
    i + 5 <= bytes.length &&
    bytes[i] === 0x25 &&
    bytes[i + 1] === 0x50 &&
    bytes[i + 2] === 0x44 &&
    bytes[i + 3] === 0x46 &&
    bytes[i + 4] === 0x2d
  );
}

export function isNdaRecord(value: unknown): value is NdaRecord {
  if (!value || typeof value !== 'object') return false;
  const record = value as NdaRecord;
  return (
    record.schemaVersion === 1 &&
    typeof record.id === 'string' &&
    RECORD_ID.test(record.id) &&
    typeof record.signerName === 'string' &&
    typeof record.signerEmail === 'string' &&
    (record.company === null || typeof record.company === 'string') &&
    typeof record.uploadedAt === 'string' &&
    (record.country === null || typeof record.country === 'string') &&
    typeof record.templateVersion === 'string' &&
    typeof record.templateSha256 === 'string' &&
    typeof record.sha256 === 'string' &&
    /^[0-9a-f]{64}$/.test(record.sha256) &&
    typeof record.retainUntil === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(record.retainUntil) &&
    typeof record.legalHold === 'boolean' &&
    typeof record.bytes === 'number' &&
    typeof record.notified === 'boolean'
  );
}
