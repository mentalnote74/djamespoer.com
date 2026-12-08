import { DOCUMENT } from '@angular/common';
import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { Icon } from '../../components/icon/icon';
import { refreshCwIcon } from '../../components/icon/icons/refresh-cw';
import { checkIcon } from '../../components/icon/icons/check';
import { trashIcon } from '../../components/icon/icons/trash';
import { sendIcon } from '../../components/icon/icons/send';
import { logInIcon } from '../../components/icon/icons/log-in';
import { RouterLink } from '@angular/router';
import { COMMENT_ERROR_COPY, CommentsApi } from './comments-api';
import {
  COMMENT_MAX,
  cleanCommentBody,
  commentLength,
  type CommentView,
  type CommentViewer,
} from './comments-contract';

type Load = 'loading' | 'ready' | 'failed';

/**
 * SCRUM-253: comments at the foot of each article. The thread loads client-side only when the
 * reader scrolls near it (`@defer (on viewport)` in the article), so the article's HTML stays
 * exactly what James wrote and its scores don't move. Comments are plain text, rendered with
 * text interpolation only, so nothing a reader types becomes markup or a link.
 */
@Component({
  selector: 'app-article-comments',
  imports: [Icon, RouterLink],
  templateUrl: './article-comments.html',
  styleUrl: './article-comments.scss',
})
export class ArticleComments {
  protected readonly icons = {
    refreshCw: refreshCwIcon,
    check: checkIcon,
    trash: trashIcon,
    send: sendIcon,
    logIn: logInIcon,
  };
  private readonly api = inject(CommentsApi);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly field = viewChild<ElementRef<HTMLTextAreaElement>>('field');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly slug = input.required<string>();
  readonly pagePath = input<string>();

  readonly load = signal<Load>('loading');
  readonly comments = signal<CommentView[]>([]);
  readonly viewer = signal<CommentViewer>({ signedIn: false, owner: false });
  readonly draft = signal('');
  readonly error = signal<string | null>(null);
  /** A failure on one comment's Approve or Delete, shown with that comment. */
  readonly actionError = signal<{ id: string; message: string } | null>(null);
  readonly busy = signal(false);
  readonly status = signal('');
  readonly max = COMMENT_MAX;

  readonly length = computed(() => commentLength(cleanCommentBody(this.draft()) ?? ''));
  readonly remaining = computed(() => this.max - this.length());
  /** Announced only near the limit, so screen readers aren't told every keystroke. */
  readonly countAnnouncement = computed(() => {
    const left = this.remaining();
    if (left < 0) return `${-left} characters over the limit.`;
    return left <= 100 ? `${left} characters left.` : '';
  });
  readonly signInLink = computed(() => {
    const pagePath = this.pagePath();
    return pagePath ? pagePath + '#comments' : `/blognostisphere/${this.slug()}`;
  });
  readonly dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'long' });

  constructor() {
    afterNextRender(() => void this.refresh());
  }

  async refresh(): Promise<void> {
    const result = await this.api.thread(this.slug());
    if (!result.ok) {
      this.load.set('failed');
      return;
    }
    this.comments.set(result.value.comments);
    this.viewer.set(result.value.viewer);
    this.load.set('ready');
  }

  date(time: number): string {
    return this.dateFormat.format(time);
  }

  iso(time: number): string {
    return new Date(time).toISOString();
  }

  async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy()) return;
    const body = cleanCommentBody(this.draft()) ?? '';
    if (!body || this.remaining() < 0) {
      this.fail(COMMENT_ERROR_COPY[body ? 'too_long' : 'empty']);
      return;
    }
    this.error.set(null);
    this.busy.set(true);
    this.status.set('Posting your comment…');
    const result = await this.api.post(this.slug(), body);
    this.busy.set(false);
    this.status.set('');
    if (!result.ok) {
      if (result.error === 'signed_out') this.viewer.set({ signedIn: false, owner: false });
      this.fail(COMMENT_ERROR_COPY[result.error]);
      return;
    }
    const comment = result.value.comment;
    this.comments.update((list) => [...list, comment]);
    this.draft.set('');
    this.status.set(
      comment.status === 'pending'
        ? 'Comment posted. It will appear for everyone once James approves it.'
        : 'Comment posted.',
    );
    this.focus(`comment-${comment.id}`);
  }

  async approve(comment: CommentView): Promise<void> {
    this.actionError.set(null);
    const result = await this.api.approve(comment.id);
    if (!result.ok) {
      this.actionError.set({ id: comment.id, message: COMMENT_ERROR_COPY[result.error] });
      return;
    }
    this.comments.update((list) =>
      list.map((item) => (item.id === comment.id ? { ...item, status: 'approved' } : item)),
    );
    this.status.set(`Approved the comment from ${comment.author}.`);
  }

  async remove(comment: CommentView): Promise<void> {
    const whose = comment.mine ? 'your comment' : `the comment from ${comment.author}`;
    if (!this.document.defaultView?.confirm(`Delete ${whose}? This can't be undone.`)) return;
    this.actionError.set(null);
    const result = await this.api.remove(comment.id);
    if (!result.ok && result.error !== 'not_found') {
      this.actionError.set({ id: comment.id, message: COMMENT_ERROR_COPY[result.error] });
      return;
    }
    this.comments.update((list) => list.filter((item) => item.id !== comment.id));
    this.status.set(`Deleted ${whose}.`);
    this.focus('comments-heading');
  }

  private fail(message: string): void {
    this.error.set(message);
    this.field()?.nativeElement.focus();
  }

  /** After Angular renders the change, so focus lands on the element that now exists. */
  private focus(id: string): void {
    afterNextRender(
      () => this.host.nativeElement.querySelector<HTMLElement>(`#${CSS.escape(id)}`)?.focus(),
      { injector: this.injector },
    );
  }
}
