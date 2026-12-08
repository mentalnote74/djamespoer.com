import { DOCUMENT } from '@angular/common';
import {
  Component,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Icon } from '../../../components/icon/icon';
import { logInIcon } from '../../../components/icon/icons/log-in';
import { saveIcon } from '../../../components/icon/icons/save';
import { xIcon } from '../../../components/icon/icons/x';
import { pencilIcon } from '../../../components/icon/icons/pencil';
import { trashIcon } from '../../../components/icon/icons/trash';
import { keyRoundIcon } from '../../../components/icon/icons/key-round';
import { logOutIcon } from '../../../components/icon/icons/log-out';
import { monitorSmartphoneIcon } from '../../../components/icon/icons/monitor-smartphone';
import { undo2Icon } from '../../../components/icon/icons/undo-2';
import { userXIcon } from '../../../components/icon/icons/user-x';
import { RouterLink } from '@angular/router';
import { AUTH_ERROR_COPY, AuthApi, type AuthResult } from '../auth-api';
import { CommentsApi } from '../../comments/comments-api';
import { commentThreadForSlug } from '../../../content/comment-threads';
import {
  DEFAULT_DISPLAY_NAME,
  DISPLAY_NAME_MAX,
  PASSKEY_NICKNAME_MAX,
  cleanLabel,
  type AuthPasskey,
  type AuthUser,
} from '../auth-contract';

type View = 'loading' | 'signed-out' | 'account' | 'unavailable';

/**
 * SCRUM-252 `/account`: display name, passkeys (add, rename, remove), sign out, sign out
 * everywhere, and account deletion behind a confirmation step. Every action is decided by the
 * Worker; this page only shows the result.
 */
@Component({
  selector: 'app-account',
  imports: [Icon, RouterLink],
  templateUrl: './account.html',
  styleUrl: './account.scss',
})
export class Account {
  protected readonly icons = {
    logIn: logInIcon,
    save: saveIcon,
    x: xIcon,
    pencil: pencilIcon,
    trash: trashIcon,
    keyRound: keyRoundIcon,
    logOut: logOutIcon,
    monitorSmartphone: monitorSmartphoneIcon,
    undo2: undo2Icon,
    userX: userXIcon,
  };
  private readonly document = inject(DOCUMENT);
  private readonly api = inject(AuthApi);
  private readonly commentsApi = inject(CommentsApi);
  private readonly confirmHeading = viewChild<ElementRef<HTMLElement>>('confirmHeading');
  private readonly deleteButton = viewChild<ElementRef<HTMLButtonElement>>('deleteButton');

  readonly view = signal<View>('loading');
  readonly user = signal<AuthUser | null>(null);
  readonly passkeys = signal<AuthPasskey[]>([]);
  readonly welcome = signal(false);
  readonly canAddPasskey = signal(false);
  readonly status = signal('');
  readonly error = signal<string | null>(null);
  readonly busy = signal(false);
  readonly displayName = signal('');
  readonly nameError = signal<string | null>(null);
  readonly newNickname = signal('');
  readonly renaming = signal<string | null>(null);
  readonly renameValue = signal('');
  readonly confirmingDelete = signal(false);
  /** SCRUM-253, owner only: articles with comments waiting for approval. */
  readonly waiting = signal<{ slug: string; title: string; path: string; count: number }[]>([]);
  readonly nameMax = DISPLAY_NAME_MAX;
  readonly nicknameMax = PASSKEY_NICKNAME_MAX;
  readonly needsName = computed(() => this.user()?.displayName === DEFAULT_DISPLAY_NAME);
  private readonly dates = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' });

  constructor() {
    afterNextRender(async () => {
      this.welcome.set(this.document.defaultView?.history.state?.welcome === true);
      const [session, support] = await Promise.all([this.api.session(), this.api.passkeySupport()]);
      this.canAddPasskey.set(support.available);
      if (!session.ok) {
        this.view.set('unavailable');
        return;
      }
      if (!session.value.user) {
        this.view.set('signed-out');
        return;
      }
      this.user.set(session.value.user);
      this.passkeys.set(session.value.passkeys ?? []);
      this.displayName.set(this.needsName() ? '' : session.value.user.displayName);
      this.view.set('account');
      if (session.value.user.role === 'owner') await this.loadWaiting();
    });
  }

  private async loadWaiting(): Promise<void> {
    const result = await this.commentsApi.pending();
    if (!result.ok) return;
    this.waiting.set(
      result.value.pending.flatMap(({ slug, count }) => {
        const thread = commentThreadForSlug(slug);
        return thread ? [{ ...thread, count }] : [];
      }),
    );
  }

  date(ms: number): string {
    return this.dates.format(ms);
  }

  /** Runs one action, announcing progress and the outcome through the status region. */
  private async act<T>(
    working: string,
    action: () => Promise<AuthResult<T> | null>,
    done: (value: T) => string,
  ): Promise<boolean> {
    if (this.busy()) return false;
    this.busy.set(true);
    this.error.set(null);
    this.status.set(working);
    const result = await action();
    this.busy.set(false);
    if (!result) {
      this.status.set('Cancelled. Nothing changed.');
      return false;
    }
    if (!result.ok) {
      this.status.set('');
      this.error.set(AUTH_ERROR_COPY[result.error]);
      if (result.error === 'signed_out') this.view.set('signed-out');
      return false;
    }
    this.status.set(done(result.value));
    return true;
  }

  async saveName(event: Event): Promise<void> {
    event.preventDefault();
    const name = cleanLabel(this.displayName(), DISPLAY_NAME_MAX);
    if (!name) {
      this.nameError.set(`Enter a display name of 1 to ${DISPLAY_NAME_MAX} characters.`);
      return;
    }
    this.nameError.set(null);
    await this.act(
      'Saving your display name…',
      () => this.api.updateProfile(name),
      ({ user }) => {
        this.user.set(user);
        this.displayName.set(user.displayName);
        return 'Display name saved.';
      },
    );
  }

  async addPasskey(event: Event): Promise<void> {
    event.preventDefault();
    const nickname = cleanLabel(this.newNickname(), PASSKEY_NICKNAME_MAX) ?? '';
    const added = await this.act(
      'Follow your browser’s prompt to create a passkey…',
      () => this.api.addPasskey(nickname),
      ({ passkeys }) => {
        this.passkeys.set(passkeys);
        return 'Passkey added. Next time, choose it from the email field on the sign-in page.';
      },
    );
    if (added) {
      this.newNickname.set('');
      this.welcome.set(false);
    }
  }

  startRename(passkey: AuthPasskey): void {
    this.renaming.set(passkey.id);
    this.renameValue.set(passkey.nickname);
  }

  async saveRename(event: Event, passkey: AuthPasskey): Promise<void> {
    event.preventDefault();
    const nickname = cleanLabel(this.renameValue(), PASSKEY_NICKNAME_MAX);
    if (!nickname) {
      this.error.set(`Enter a passkey name of 1 to ${PASSKEY_NICKNAME_MAX} characters.`);
      return;
    }
    const saved = await this.act(
      'Renaming your passkey…',
      () => this.api.renamePasskey(passkey.id, nickname),
      ({ passkeys }) => {
        this.passkeys.set(passkeys);
        return `Passkey renamed to ${nickname}.`;
      },
    );
    if (saved) this.renaming.set(null);
  }

  async remove(passkey: AuthPasskey): Promise<void> {
    await this.act(
      'Removing your passkey…',
      () => this.api.removePasskey(passkey.id),
      ({ passkeys }) => {
        this.passkeys.set(passkeys);
        return `Passkey ${passkey.nickname} removed. Also delete it from your device's password manager.`;
      },
    );
  }

  async signOut(everywhere: boolean): Promise<void> {
    const done = await this.act(
      everywhere ? 'Signing out everywhere…' : 'Signing out…',
      () => this.api.signOut(everywhere),
      () => (everywhere ? 'Signed out on every device.' : 'Signed out.'),
    );
    if (done) this.signedOut();
  }

  askDelete(): void {
    this.confirmingDelete.set(true);
    setTimeout(() => this.confirmHeading()?.nativeElement.focus());
  }

  cancelDelete(): void {
    this.confirmingDelete.set(false);
    setTimeout(() => this.deleteButton()?.nativeElement.focus());
  }

  async confirmDelete(): Promise<void> {
    const done = await this.act(
      'Deleting your account…',
      () => this.api.deleteAccount(),
      () => 'Your account has been deleted.',
    );
    if (done) this.signedOut();
  }

  private signedOut(): void {
    this.user.set(null);
    this.passkeys.set([]);
    this.confirmingDelete.set(false);
    this.view.set('signed-out');
  }
}
