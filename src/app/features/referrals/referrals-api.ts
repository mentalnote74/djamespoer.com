import { Injectable } from '@angular/core';
import type {
  MyReferralsResponse,
  ReferralError,
  ReferralErrorType,
  ReferralInput,
  ReferralView,
} from './referrals-contract';

export type ReferralResult<T> = { ok: true; value: T } | ({ ok: false } & ReferralError);

const KNOWN_ERRORS: readonly ReferralErrorType[] = [
  'invalid_request',
  'invalid_field',
  'signed_out',
  'forbidden',
  'rate_limited',
  'not_found',
  'unavailable',
];

/**
 * SCRUM-417: the one boundary between the Refer James panel and the Worker's /api/referrals
 * routes. The Worker decides who may refer, review or publish; this only carries the request.
 */
@Injectable({ providedIn: 'root' })
export class ReferralsApi {
  private async request<T>(path: string, body?: object): Promise<ReferralResult<T>> {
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
      const value = (await response.json().catch(() => null)) as (T & Partial<ReferralError>) | null;
      if (response.ok && value) return { ok: true, value };
      const error = value?.error && KNOWN_ERRORS.includes(value.error) ? value.error : 'unavailable';
      return { ok: false, error, ...(value?.field ? { field: value.field } : {}) };
    } catch {
      return { ok: false, error: 'unavailable' };
    }
  }

  mine(): Promise<ReferralResult<MyReferralsResponse>> {
    return this.request('/api/referrals/mine');
  }

  create(input: ReferralInput): Promise<ReferralResult<{ referral: ReferralView }>> {
    return this.request('/api/referrals', input);
  }

  review(): Promise<ReferralResult<{ referrals: ReferralView[] }>> {
    return this.request('/api/referrals/review');
  }

  decide(id: string, decision: 'approve' | 'reject' | 'revoke'): Promise<ReferralResult<{ referral: ReferralView }>> {
    return this.request(`/api/referrals/${encodeURIComponent(id)}/${decision}`, {});
  }
}
