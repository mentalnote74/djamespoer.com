import {
  Component,
  inject,
  viewChild,
  ElementRef,
  effect,
  afterNextRender,
  Injector,
  signal,
  DestroyRef,
} from '@angular/core';
import { PublicAnalytics } from '../../services/public-analytics';
import { RigbyExposure } from '../../services/rigby-exposure';
import { DOCUMENT } from '@angular/common';
import { RigbyPreferences } from '../cookie-preferences/rigby-preferences';
import { CookiePreferencesService } from '../cookie-preferences/cookie-preferences.service';
import { Icon } from '../../components/icon/icon';
import { skipForwardIcon } from '../../components/icon/icons/skip-forward';

@Component({
  selector: 'app-rigby-greeting',
  imports: [Icon, RigbyExposure],
  templateUrl: './rigby-greeting.html',
  styleUrl: './rigby-greeting.scss',
})
export class RigbyGreeting {
  protected readonly icons = { skipForward: skipForwardIcon };
  private readonly analytics = inject(PublicAnalytics);
  readonly rigby = inject(RigbyPreferences);
  private readonly preferences = inject(CookiePreferencesService);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('hello');
  private readonly title = viewChild<ElementRef<HTMLElement>>('title');
  readonly still = signal(true);
  readonly playing = signal(false);
  private celebrationTimer: number | undefined;
  private seen = 0;
  private returnTarget: HTMLElement | null = null;
  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.document.defaultView?.clearTimeout(this.celebrationTimer);
      this.rigby.greetingOpen.set(false);
    });
    effect(() => {
      const request = this.rigby.greetingRequest(),
        opened = this.preferences.opened();
      if (!request || request <= this.seen || opened || !this.dialog()) return;
      this.seen = request;
      afterNextRender(
        () => {
          const dialog = this.dialog()?.nativeElement;
          if (!dialog || this.document.querySelector('dialog[open]')) return;
          this.returnTarget =
            this.document.activeElement instanceof HTMLElement ? this.document.activeElement : null;
          this.still.set(
            this.rigby.paused() ||
              !!this.document.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches,
          );
          this.playing.set(false);
          this.rigby.greetingOpen.set(true);
          dialog.showModal();
          this.title()?.nativeElement.focus();
          try {
            this.document.defaultView?.localStorage.setItem('rigby.greeting.seen.v1', '1');
          } catch {
            /* Optional storage. */
          }
        },
        { injector: this.injector },
      );
    });
  }
  startPlaying(): void {
    if (this.playing()) return;
    this.rigby.choose(true, false);
    this.analytics.track('rigby_play', { location: 'rigby', action: 'play' });
    this.playing.set(true);
    const view = this.document.defaultView;
    if (view) this.celebrationTimer = view.setTimeout(() => this.close(), 3200);
    else this.close();
  }
  maybeLater(event?: Event): void {
    this.rigby.choose(false);
    this.close(event);
  }
  close(event?: Event): void {
    event?.preventDefault();
    this.document.defaultView?.clearTimeout(this.celebrationTimer);
    this.dialog()?.nativeElement.close();
    this.rigby.greetingOpen.set(false);
    // The companion is hidden while a modal is open; restore after its lane is rendered again.
    const view = this.document.defaultView;
    const restore = () => {
      const target =
        this.returnTarget?.isConnected &&
        this.returnTarget !== this.document.body &&
        this.returnTarget.getClientRects().length > 0
          ? this.returnTarget
          : this.document.querySelector<HTMLElement>(
              this.rigby.enabled() ? '.companion-hello, main' : 'main',
            );
      target?.focus({ preventScroll: true });
    };
    if (view) view.requestAnimationFrame(() => view.requestAnimationFrame(restore));
    else restore();
  }
}
