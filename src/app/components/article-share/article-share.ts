import { articleCode } from '../../content/campaign-path';
import { DOCUMENT } from '@angular/common';
import { Component, afterNextRender, computed, inject, input, signal } from '@angular/core';
import { Icon } from '../icon/icon';
import { linkIcon } from '../icon/icons/link';
import { share2Icon } from '../icon/icons/share-2';
import { SITE_ORIGIN } from '../../content/public-pages';
import { SOCIAL_PROFILES } from '../../content/social-profiles';
import { PublicAnalytics, type ShareNetwork } from '../../services/public-analytics';

const SHARE_CODES: Record<ShareNetwork, string> = {
  linkedin: '7k',
  x: '9v',
  facebook: '3j',
  bluesky: '6p',
  native: 'c9',
  copy: 'n7',
};

type LinkNetwork = Exclude<ShareNetwork, 'native' | 'copy'>;
interface ShareLink {
  network: LinkNetwork;
  label: string;
  href: string;
}

/**
 * SCRUM-250: plain share links, so no network script, SDK or cookie loads until a visitor
 * clicks. SCRUM-260: one share action, the browser's share sheet where it offers one and a
 * copied link everywhere else.
 */
@Component({
  selector: 'app-article-share',
  imports: [Icon],
  templateUrl: './article-share.html',
  styleUrl: './article-share.scss',
})
export class ArticleShare {
  protected readonly icons = { link: linkIcon, share2: share2Icon };
  private readonly document = inject(DOCUMENT);
  private readonly analytics = inject(PublicAnalytics);
  private statusTimer: ReturnType<typeof setTimeout> | undefined;

  readonly slug = input.required<string>();
  readonly title = input.required<string>();

  readonly pagePath = input<`/${string}`>();
  readonly url = computed(
    () => SITE_ORIGIN + (this.pagePath() ?? '/blognostisphere/' + this.slug()),
  );
  /** Same networks, same order as the nav's social links (SOCIAL_PROFILES). */
  readonly links = computed<ShareLink[]>(() => {
    const url = (network: LinkNetwork) => encodeURIComponent(this.shareUrl(network));
    const title = encodeURIComponent(this.title());
    const intents: Record<LinkNetwork, string> = {
      linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${url('linkedin')}`,
      x: `https://x.com/intent/post?text=${title}&url=${url('x')}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${url('facebook')}`,
      bluesky: `https://bsky.app/intent/compose?text=${title}%20${url('bluesky')}`,
    };
    return SOCIAL_PROFILES.map(({ id, label }) => ({ network: id, label, href: intents[id] }));
  });
  /** Set after hydration, so the prerendered page and the first client render agree. */
  readonly canShare = signal(false);
  readonly status = signal('');

  constructor() {
    afterNextRender(() => {
      const nav = this.document.defaultView?.navigator;
      this.canShare.set(typeof nav?.share === 'function');
    });
  }

  shared(network: ShareNetwork): void {
    this.analytics.track('article_share', { location: 'page-content', network });
  }

  async share(): Promise<void> {
    try {
      await this.document.defaultView?.navigator.share({
        title: this.title(),
        url: this.shareUrl('native'),
      });
      this.shared('native');
    } catch {
      // Closing the share sheet rejects too; nothing to report.
    }
  }

  async copy(): Promise<void> {
    const url = this.shareUrl('copy');
    try {
      await this.document.defaultView?.navigator.clipboard.writeText(url);
      this.announce('Link copied.');
      this.shared('copy');
    } catch {
      // Stays up, so the visitor can copy the link by hand.
      this.announce(`Couldn't copy. The link is ${url}`, false);
    }
  }

  private shareUrl(network: ShareNetwork): string {
    const code = articleCode(this.slug(), SHARE_CODES[network]);
    if (!code) throw new Error('Missing published article code');
    return this.url() + '?campaign=' + code;
  }

  private announce(message: string, fades = true): void {
    clearTimeout(this.statusTimer);
    this.status.set(message);
    if (fades) this.statusTimer = setTimeout(() => this.status.set(''), 6000);
  }
}
