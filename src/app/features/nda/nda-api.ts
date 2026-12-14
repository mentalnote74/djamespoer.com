import { Injectable } from '@angular/core';
import type { NdaConfig, NdaErrorCode, NdaReceipt, NdaRecord } from './nda-contract';

export type NdaResult<T> = { ok: true; value: T } | { ok: false; error: NdaErrorCode };

const KNOWN: readonly NdaErrorCode[] = [
  'invalid_request',
  'invalid_name',
  'invalid_email',
  'invalid_company',
  'invalid_pdf',
  'too_large',
  'consent_required',
  'verification_failed',
  'rate_limited',
  'unavailable',
];

/**
 * The /nda page and the owner review page talk to /api/nda only through here.
 * The session cookie is HttpOnly. This service never reads it.
 */
@Injectable({ providedIn: 'root' })
export class NdaApi {
  config(): Promise<NdaResult<NdaConfig>> {
    return this.request('/api/nda/config');
  }

  upload(body: FormData): Promise<NdaResult<NdaReceipt>> {
    return this.request('/api/nda', { method: 'POST', body });
  }

  records(): Promise<NdaResult<{ records: NdaRecord[] }>> {
    return this.request('/api/nda/records');
  }

  hold(id: string, hold: boolean): Promise<NdaResult<{ id: string; legalHold: boolean }>> {
    return this.request(`/api/nda/records/${id}/hold`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ hold }),
    });
  }

  private async request<T>(path: string, init?: RequestInit): Promise<NdaResult<T>> {
    try {
      const headers = new Headers(init?.headers);
      headers.set('Accept', 'application/json');
      const response = await fetch(path, {
        credentials: 'same-origin',
        ...init,
        headers,
      });
      const value = (await response.json().catch(() => null)) as (T & { error?: NdaErrorCode }) | null;
      if (response.ok && value) return { ok: true, value };
      const error = value?.error;
      return { ok: false, error: error && KNOWN.includes(error) ? error : 'unavailable' };
    } catch {
      return { ok: false, error: 'unavailable' };
    }
  }
}
