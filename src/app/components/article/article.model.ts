import type { SafeHtml } from '@angular/platform-browser';
import type { ArticleSummary } from '../../content/articles';

export interface Article extends ArticleSummary {
  /** Optional visible H1; the canonical title remains unchanged. */
  heading?: string;
  byline?: string;
  signoff?: string;
  /** Plain HTML projection for text consumers. */
  body: string;
  /** Supplied only by the canonical route resolver for validated build output. */
  publishedBody?: SafeHtml;
  coffeeTip?: boolean;
  sources: readonly { label: string; url: string }[];
}
