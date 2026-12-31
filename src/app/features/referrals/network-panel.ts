import { Component, signal, computed, afterNextRender } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SITE_ORIGIN } from '../../content/public-pages';
import {
  versions,
  networkLabels,
  outcomes,
  buildNetworkCard,
  invalidNetworkField,
  type NetworkButton,
  type NetworkInput,
  type NetworkItem,
} from './mynetwork-contract';

const endpoint = '/api/referrals/mynetwork';
const empty = (): NetworkInput => ({
  parentCode: '',
  campaign: '',
  recipientName: '',
  recipientEmail: '',
  subject: '',
  note: '',
  version: versions[0].assetId,
  accordion: 'bullets',
  buttons: ['email', 'resume', 'refer'],
});
@Component({
  selector: 'app-network-panel',
  imports: [FormsModule, DatePipe],
  templateUrl: './network-panel.html',
  styleUrl: './network-panel.scss',
})
export class NetworkPanel {
  readonly outcomes = outcomes;
  readonly versions = versions;
  nextContact() {
    const { campaign, version, buttons, accordion } = this.data();
    this.data.set({ ...empty(), campaign, version, buttons, accordion });
    this.message.set('Campaign and card settings copied. Add a new recipient and message.');
  }
  readonly labels = networkLabels;
  readonly items = signal<NetworkItem[]>([]);
  readonly busy = signal(false);
  readonly message = signal('');
  readonly filter = signal('');
  readonly visible = computed(() =>
    this.items().filter((i) =>
      [i.code, i.parentCode, i.recipientName, i.recipientEmail, i.campaign, i.status, i.objective, i.outcome]
        .join(' ')
        .toLowerCase()
        .includes(this.filter().trim().toLowerCase()),
    ),
  );
  readonly data = signal(empty());
  readonly current = computed(() => this.items().find((i) => i.id === this.data().id));
  readonly locked = computed(() => !!this.current() && this.current()?.status !== 'draft');
  readonly business = computed(() => this.data().version === 'consulting');
  readonly options = computed<NetworkButton[]>(() =>
    this.business()
      ? ['quote', 'services', 'work', 'email', 'refer']
      : ['email', 'resume', 'work', 'refer'],
  );
  readonly preview = computed(() =>
    invalidNetworkField(this.data()) ? null : buildNetworkCard(this.data(), 'preview'),
  );
  readonly url = computed(() => {
    const i = this.current();
    return i && ['published', 'sent', 'failed', 'sending'].includes(i.status)
      ? SITE_ORIGIN + '/' + i.code
      : '';
  });
  constructor() {
    afterNextRender(() => void this.request(''));
  }
  patch(value: Partial<NetworkInput>) {
    this.data.update((i) => ({ ...i, ...value }));
    this.message.set('');
  }
  changeVersion(version: string) {
    if ((version === 'consulting') === this.business()) this.patch({ version });
    else
      this.patch({
        version,
        buttons:
          version === 'consulting' ? ['quote', 'services', 'refer'] : ['email', 'resume', 'refer'],
      });
  }
  toggle(b: NetworkButton) {
    const a = this.data().buttons;
    this.patch({ buttons: a.includes(b) ? a.filter((x) => x !== b) : [...a, b] });
  }
  label(version: string) {
    return versions.find((v) => v.assetId === version)?.title;
  }
  open(item?: NetworkItem) {
    if (this.dirty() && !confirm('Discard unsaved changes?')) return;
    this.data.set(item ? this.fields(item) : empty());
    this.message.set('');
  }
  private fields(i: NetworkItem): NetworkInput {
    const {
      id,
      campaign,
      recipientName,
      recipientEmail,
      subject,
      note,
      version,
      accordion,
      buttons,
    } = i;
    return {
      parentCode: i.parentCode ?? '',
      id,
      campaign,
      recipientName,
      recipientEmail,
      subject,
      note,
      version,
      accordion,
      buttons,
    };
  }
  dirty() {
    const row = this.current();
    const a = row ? this.fields(row) : empty();
    return (Object.keys(a) as (keyof NetworkInput)[]).some(
      (k) => JSON.stringify(a[k]) !== JSON.stringify(this.data()[k]),
    );
  }
  async copy() {
    try {
      await navigator.clipboard.writeText(this.url());
      this.message.set('Link copied.');
    } catch {
      this.message.set('Select the link and copy it manually.');
    }
  }
  async request(action: '' | 'save' | 'publish' | 'send' | 'revoke' | 'outcome', outcome?: string) {
    if (this.busy()) return;
    const i = this.current();
    if (action === 'send' && !confirm('Send this email now to ' + i?.recipientEmail + '?')) return;
    if (action === 'revoke' && !confirm('Disable this link permanently?')) return;
    this.busy.set(true);
    this.message.set('');
    try {
      const path =
        action && action !== 'save' ? '/' + encodeURIComponent(i!.id) + '/' + action : '';
      const r = await fetch(endpoint + path, {
        credentials: 'same-origin',
        cache: 'no-store',
        ...(action
          ? {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(
                action === 'save' ? this.data() : { revision: i?.updatedAt, outcome },
              ),
            }
          : {}),
      });
      const result = (await r.json()) as {
        items?: NetworkItem[];
        item?: NetworkItem;
        field?: string;
        error?: string;
      };
      const row = result.item;
      if (row) {
        this.items.update((list) => [row, ...list.filter((a) => a.id !== row.id)]);
        this.data.set(this.fields(row));
      }
      if (r.status === 401 || r.status === 403) {
        this.items.set([]);
        this.data.set(empty());
        this.message.set('Sign in as owner again.');
        return;
      }
      if (!r.ok) {
        this.message.set(
          result.field
            ? 'Check ' + result.field + '.'
            : result.error === 'email_failed'
              ? 'Delivery unconfirmed. Check your mailbox before contacting them again.'
              : 'Could not confirm this change. Refresh the tracker before retrying.',
        );
        return;
      }
      if (result.items) {
        this.items.set(result.items);
        const selected = this.current();
        if (i) this.data.set(selected ? this.fields(selected) : empty());
      }
      this.message.set(
        {
          '': 'Tracker refreshed.',
          save: 'Draft saved.',
          publish: 'Link published. No email sent.',
          send: 'Email accepted for sending.',
          revoke: 'Link revoked.',
          outcome: 'Outcome recorded.',
        }[action],
      );
    } catch {
      this.message.set('Could not confirm the result. Refresh the tracker before retrying.');
    } finally {
      this.busy.set(false);
    }
  }
}
