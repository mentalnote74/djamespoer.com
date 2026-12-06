// SCRUM-253: the shapes the comments section and the Worker's /api/comments/* routes agree on.
// Shared by both sides, so it holds only types and plain constants.

export const COMMENT_MAX = 2000;

export type CommentStatus = 'pending' | 'approved';

/** Why a request failed. The client turns each code into its own copy. */
export type CommentErrorType =
  | 'invalid_request'
  | 'empty'
  | 'too_long'
  | 'not_found'
  | 'signed_out'
  | 'forbidden'
  | 'rate_limited'
  | 'unavailable';

export interface CommentView {
  id: string;
  author: string;
  body: string;
  createdAt: number;
  status: CommentStatus;
  /** The signed-in reader wrote it, so they may delete it. */
  mine: boolean;
  /** SCRUM-273: written by the site owner. Set only by the server from the account's role. */
  owner: boolean;
}

export interface CommentViewer {
  signedIn: boolean;
  owner: boolean;
}

/** GET /api/comments/<slug>: approved comments oldest first, plus pending ones the viewer may see. */
export interface CommentsResponse {
  comments: CommentView[];
  viewer: CommentViewer;
}

/** GET /api/comments/pending (owner only). */
export interface PendingCommentsResponse {
  pending: { slug: string; count: number }[];
}

/** Plain text only: no control characters but line breaks, at most one blank line in a row. */
export function cleanCommentBody(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return value
    .replace(/\r\n?/g, '\n')
    .replace(/[^\P{Cc}\n]|\p{Cf}/gu, '')
    .replace(/[^\S\n]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export const commentLength = (body: string): number => [...body].length;
