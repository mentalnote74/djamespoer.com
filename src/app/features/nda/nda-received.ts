import { afterNextRender, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../../components/icon/icon';
import { downloadIcon } from '../../components/icon/icons/download';
import { logInIcon } from '../../components/icon/icons/log-in';
import { shieldCheckIcon } from '../../components/icon/icons/shield-check';
import { undo2Icon } from '../../components/icon/icons/undo-2';
import { AuthApi } from '../auth/auth-api';
import { NdaApi } from './nda-api';
import { formatNdaDay, type NdaRecord } from './nda-contract';

type View = 'gate' | 'forbidden' | 'list' | 'unavailable';

/**
 * Owner review for signed NDAs. The prerendered page is the sign-in gate, so no signer
 * details are in the HTML. The list loads only after the existing session says `owner`.
 */
@Component({
  selector: 'app-nda-received',
  imports: [Icon, RouterLink],
  templateUrl: './nda-received.html',
  styleUrl: './nda-received.scss',
})
export class NdaReceived {
  protected readonly icons = {
    logIn: logInIcon,
    download: downloadIcon,
    shield: shieldCheckIcon,
    undo: undo2Icon,
  };
  protected readonly day = formatNdaDay;
  private readonly auth = inject(AuthApi);
  private readonly api = inject(NdaApi);

  readonly view = signal<View>('gate');
  readonly records = signal<NdaRecord[]>([]);
  readonly error = signal<string | null>(null);
  readonly status = signal('');
  readonly busy = signal<string | null>(null);

  constructor() {
    afterNextRender(() => void this.load());
  }

  private async load(): Promise<void> {
    const session = await this.auth.session();
    if (!session.ok) {
      this.view.set(session.error === 'signed_out' ? 'gate' : 'unavailable');
      return;
    }
    if (!session.value.user) {
      this.view.set('gate');
      return;
    }
    if (session.value.user.role !== 'owner') {
      this.view.set('forbidden');
      return;
    }
    const list = await this.api.records();
    if (!list.ok) {
      this.view.set('unavailable');
      return;
    }
    this.records.set(list.value.records);
    this.view.set('list');
  }

  async hold(record: NdaRecord): Promise<void> {
    if (this.busy()) return;
    const next = !record.legalHold;
    this.busy.set(record.id);
    this.error.set(null);
    const result = await this.api.hold(record.id, next);
    this.busy.set(null);
    if (!result.ok) {
      this.error.set("The hold didn't change. Try again.");
      return;
    }
    this.records.update((records) =>
      records.map((item) => (item.id === record.id ? { ...item, legalHold: result.value.legalHold } : item)),
    );
    this.status.set(next ? `Legal hold placed for ${record.signerName}.` : `Legal hold released for ${record.signerName}.`);
  }

  fileHref(id: string): string {
    return `/api/nda/records/${id}/file`;
  }
}
