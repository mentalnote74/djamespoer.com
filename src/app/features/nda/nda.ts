import { Component, ElementRef, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../../components/icon/icon';
import { checkIcon } from '../../components/icon/icons/check';
import { downloadIcon } from '../../components/icon/icons/download';
import { fileTextIcon } from '../../components/icon/icons/file-text';
import { loaderCircleIcon } from '../../components/icon/icons/loader-circle';
import { uploadIcon } from '../../components/icon/icons/upload';
import {
  NDA_COMPANY_MAX,
  NDA_EMAIL_MAX,
  NDA_MAX_BYTES,
  NDA_NAME_MAX,
  NDA_TEMPLATE_DATE_LABEL,
  NDA_TEMPLATE_VERSION,
  acceptedPdfType,
  cleanCompany,
  cleanEmail,
  cleanLine,
  pdfMagicOffset,
  type NdaErrorCode,
  type NdaReceipt,
} from './nda-contract';

const ERROR_COPY: Record<NdaErrorCode, string> = {
  rate_limited: 'Too many uploads from this network. Wait a minute and try again.',
  invalid_file: 'Choose a PDF file. Other file types are not accepted.',
  too_large: 'That PDF is larger than 10 MB.',
  invalid_name: 'Enter the name of the person who signed.',
  invalid_email: 'Enter a valid email address.',
  invalid_company: 'Company names can be at most 160 characters.',
  consent_required: 'Agree to electronic storage, as Section 15.8 describes, before uploading.',
  turnstile_failed: 'Complete the person check, then submit again.',
  unavailable:
    'Uploading is unavailable right now. Email the signed PDF to djamespoer@djamespoer.com.',
  invalid_request: 'The upload could not be read. Try again.',
};

interface TurnstileApi {
  render(
    element: HTMLElement,
    options: {
      sitekey: string;
      callback: (token: string) => void;
      'error-callback'?: () => void;
      'expired-callback'?: () => void;
    },
  ): string;
  reset?: (widgetId?: string) => void;
}

interface UploadConfig {
  templateVersion: string;
  maxBytes: number;
  siteKey: string | null;
}

interface ReceiptView extends NdaReceipt {
  receivedLabel: string;
}

function loadTurnstileScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const prior = document.querySelector<HTMLScriptElement>('script[data-turnstile]');
    if (prior) {
      prior.addEventListener('load', () => resolve(), { once: true });
      prior.addEventListener('error', () => reject(new Error('turnstile')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.dataset['turnstile'] = 'explicit';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('turnstile'));
    document.head.appendChild(script);
  });
}

function formatReceived(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const formatted = new Intl.DateTimeFormat('en-US', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'America/New_York',
  }).format(date);
  return `${formatted} ET`;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

/**
 * /nda. Downloads are static files. The Turnstile script loads only after the
 * visitor uses the form, so it stays off the first paint of this page and off
 * every other page.
 */
@Component({
  imports: [Icon, RouterLink],
  templateUrl: './nda.html',
  styleUrl: './nda.scss',
})
export class NdaPage {
  protected readonly icons = {
    download: downloadIcon,
    fileText: fileTextIcon,
    upload: uploadIcon,
    loader: loaderCircleIcon,
    check: checkIcon,
  };
  protected readonly templateDate = NDA_TEMPLATE_DATE_LABEL;
  protected readonly templateVersion = NDA_TEMPLATE_VERSION;
  protected readonly nameMax = NDA_NAME_MAX;
  protected readonly emailMax = NDA_EMAIL_MAX;
  protected readonly companyMax = NDA_COMPANY_MAX;

  protected readonly error = signal<string | null>(null);
  protected readonly invalidField = signal<
    'name' | 'email' | 'company' | 'file' | 'consent' | null
  >(null);
  protected readonly busy = signal(false);
  protected readonly checkMessage = signal('');
  /** null until the config request finishes. False means upload is not offered. */
  protected readonly uploadReady = signal<boolean | null>(null);
  protected readonly receipt = signal<ReceiptView | null>(null);
  private readonly turnstileToken = signal('');
  private readonly turnstileHost = viewChild<ElementRef<HTMLElement>>('turnstileHost');
  private readonly receivedHeading = viewChild<ElementRef<HTMLElement>>('receivedHeading');
  private readonly host = inject(ElementRef<HTMLElement>);
  private siteKey: string | null = null;
  private widgetId = '';
  private checkPending = false;

  constructor() {
    afterNextRender(() => {
      void this.loadConfig();
      // Listeners stay out of the prerendered event list, so this page does not
      // add another inline-script hash to the Content Security Policy.
      const form = this.host.nativeElement.querySelector('form');
      form?.addEventListener('focusin', () => this.prepareCheck());
      form?.addEventListener('submit', (event: Event) => void this.submit(event));
    });
  }

  /** Loads the person check the first time the form is used. */
  protected prepareCheck(): void {
    if (!this.siteKey || this.widgetId || this.checkPending) return;
    this.checkPending = true;
    void this.mountTurnstile()
      .catch(() => {
        this.checkMessage.set(
          'The person check could not load. Try again, or email the signed PDF.',
        );
      })
      .finally(() => {
        this.checkPending = false;
      });
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy()) return;
    if (this.uploadReady() === null) await this.loadConfig();
    this.error.set(null);
    this.invalidField.set(null);

    const form = event.currentTarget;
    if (!(form instanceof HTMLFormElement)) return;
    const data = new FormData(form);
    const name = cleanLine(data.get('name'), NDA_NAME_MAX);
    if (!name) return this.fail('name', 'invalid_name');
    const email = cleanEmail(data.get('email'));
    if (!email) return this.fail('email', 'invalid_email');
    const company = cleanCompany(data.get('company'));
    if (company === 'invalid') return this.fail('company', 'invalid_company');
    const fileInput = form.querySelector('#nda-file');
    const file = fileInput instanceof HTMLInputElement ? fileInput.files?.[0] : undefined;
    if (!file || file.size === 0) return this.fail('file', 'invalid_file');
    if (file.size > NDA_MAX_BYTES) return this.fail('file', 'too_large');
    if (!acceptedPdfType(file.type, file.name)) return this.fail('file', 'invalid_file');
    const head = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
    if (pdfMagicOffset(head) < 0) return this.fail('file', 'invalid_file');
    if (data.get('consent') !== 'yes') return this.fail('consent', 'consent_required');
    if (!this.siteKey || this.uploadReady() === false) return this.fail(null, 'unavailable');

    if (!this.turnstileToken()) {
      await this.mountTurnstile().catch(() => undefined);
      if (!this.turnstileToken()) return this.fail(null, 'turnstile_failed');
    }

    const body = new FormData();
    body.set('name', name);
    body.set('email', email);
    if (company) body.set('company', company);
    body.set('consent', 'yes');
    body.set('turnstile', this.turnstileToken());
    body.set('file', file, file.name);

    this.busy.set(true);
    try {
      const response = await fetch('/api/nda', {
        method: 'POST',
        body,
        headers: { Accept: 'application/json' },
      });
      const raw = await response.text();
      let payload: (NdaReceipt & { error?: NdaErrorCode }) | null = null;
      if (raw) {
        try {
          payload = JSON.parse(raw) as NdaReceipt & { error?: NdaErrorCode };
        } catch {
          payload = null;
        }
      }
      if (!response.ok || !payload?.sha256 || !payload.uploadedAt) {
        const code =
          payload && typeof payload.error === 'string' && payload.error in ERROR_COPY
            ? payload.error
            : 'unavailable';
        const field =
          code === 'invalid_name'
            ? 'name'
            : code === 'invalid_email'
              ? 'email'
              : code === 'invalid_company'
                ? 'company'
                : code === 'invalid_file' || code === 'too_large'
                  ? 'file'
                  : code === 'consent_required'
                    ? 'consent'
                    : null;
        this.fail(field, code);
        this.turnstileToken.set('');
        if (this.widgetId) window.turnstile?.reset?.(this.widgetId);
        return;
      }
      this.receipt.set({
        sha256: payload.sha256,
        uploadedAt: payload.uploadedAt,
        templateVersion: payload.templateVersion || this.templateVersion,
        receivedLabel: formatReceived(payload.uploadedAt),
      });
      setTimeout(() => this.receivedHeading()?.nativeElement.focus());
    } catch {
      this.fail(null, 'unavailable');
    } finally {
      this.busy.set(false);
    }
  }

  protected uploadAnother(): void {
    this.receipt.set(null);
    this.error.set(null);
    this.invalidField.set(null);
    this.turnstileToken.set('');
    this.host.nativeElement.querySelector('form')?.reset();
    if (this.widgetId) window.turnstile?.reset?.(this.widgetId);
  }

  private async loadConfig(): Promise<void> {
    try {
      const response = await fetch('/api/nda', { headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error('config');
      const config = JSON.parse(await response.text()) as UploadConfig;
      this.siteKey = typeof config.siteKey === 'string' && config.siteKey ? config.siteKey : null;
      this.uploadReady.set(!!this.siteKey);
    } catch {
      this.siteKey = null;
      this.uploadReady.set(false);
    }
  }

  private async mountTurnstile(): Promise<void> {
    if (!this.siteKey || this.widgetId) return;
    await loadTurnstileScript();
    const host = this.turnstileHost()?.nativeElement;
    const api = window.turnstile;
    if (!host || !api) throw new Error('turnstile');
    this.widgetId = api.render(host, {
      sitekey: this.siteKey,
      callback: (token) => {
        this.turnstileToken.set(token);
        this.checkMessage.set('');
      },
      'error-callback': () => {
        this.turnstileToken.set('');
        this.checkMessage.set('The person check failed. Try it again.');
      },
      'expired-callback': () => {
        this.turnstileToken.set('');
        this.checkMessage.set('The person check expired. Complete it again.');
      },
    });
  }

  private fail(
    field: 'name' | 'email' | 'company' | 'file' | 'consent' | null,
    code: NdaErrorCode,
  ): void {
    this.invalidField.set(field);
    this.error.set(ERROR_COPY[code]);
    setTimeout(() => {
      const root = this.host.nativeElement as HTMLElement;
      const target = root.querySelector(field ? `#nda-${field}` : '#nda-error');
      if (target instanceof HTMLElement) target.focus();
    });
  }
}
