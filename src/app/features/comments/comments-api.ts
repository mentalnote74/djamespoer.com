import { Injectable } from '@angular/core';
import type {
  CommentErrorType,
  CommentView,
  CommentsResponse,
  PendingCommentsResponse,
} from './comments-contract';

export type CommentResult<T> = { ok: true; value: T } | { ok: false; error: CommentErrorType };

const KNOWN_ERRORS: readonly CommentErrorType[] = [
  'invalid_request',
  'empty',
  'too_long',
  'not_found',
  'signed_out',
  'forbidden',
  'rate_limited',
  'unavailable',
];

/**
 * SCRUM-253: the one boundary between the comments UI and the Worker's /api/comments/* routes.
 * The Worker decides who may see, post, approve or delete; this only carries the request.
 */
@Injectable({ providedIn: 'root' })
export class CommentsApi {
  private async request<T>(path: string, body?: object): Promise<CommentResult<T>> {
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
        | (T & { error?: CommentErrorType })
        | null;
      if (response.ok && value) return { ok: true, value };
      const error = value?.error;
      return { ok: false, error: error && KNOWN_ERRORS.includes(error) ? error : 'unavailable' };
    } catch {
      return { ok: false, error: 'unavailable' };
    }
  }

  thread(slug: string): Promise<CommentResult<CommentsResponse>> {
    return this.request(`/api/comments/${encodeURIComponent(slug)}`);
  }

  post(slug: string, body: string): Promise<CommentResult<{ comment: CommentView }>> {
    return this.request(`/api/comments/${encodeURIComponent(slug)}`, { body });
  }

  approve(id: string): Promise<CommentResult<{ ok: true }>> {
    return this.request(`/api/comments/${encodeURIComponent(id)}/approve`, {});
  }

  remove(id: string): Promise<CommentResult<{ ok: true }>> {
    return this.request(`/api/comments/${encodeURIComponent(id)}/delete`, {});
  }

  /** Owner only: how many comments wait on each article. */
  pending(): Promise<CommentResult<PendingCommentsResponse>> {
    return this.request('/api/comments/pending');
  }
}

/** What each failure says to the reader. */
export const COMMENT_ERROR_COPY: Record<CommentErrorType, string> = {
  invalid_request: "That didn't work. Reload the page and try again.",
  empty: 'Write a comment before posting.',
  too_long: 'Comments can be up to 2,000 characters. Shorten yours and try again.',
  not_found: 'That comment is gone. It may have been deleted already.',
  signed_out: "You're signed out. Sign in again to comment.",
  forbidden: "That request wasn't allowed. Reload the page and try again.",
  rate_limited: "You've posted several comments in a short time. Wait a few minutes, then try again.",
  unavailable: "Comments aren't available right now. Try again in a few minutes.",
};
