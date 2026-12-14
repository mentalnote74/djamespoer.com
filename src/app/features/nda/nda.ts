import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../../components/icon/icon';
import { downloadIcon } from '../../components/icon/icons/download';
import { uploadIcon } from '../../components/icon/icons/upload';
import { cleanLabel, normalEmail } from '../auth/auth-contract';
import { NdaApi } from './nda-api';
import {
  NDA_COMPANY_MAX,
  NDA_DOCX_PATH,
  NDA_MAX_BYTES,
  NDA_NAME_MAX,
  NDA_PDF_PATH,
  NDA_TEMPLATE_VERSION,
  NDA_TURNSTILE_ACTION,
  formatNdaDay,
  pdfMagicAt,
  type NdaErrorCode,
  type NdaReceipt,
} from './nda-contract';

const COPY: Record<NdaErrorCode, string> = {
  invalid_request: "That upload didn't go through. Check the form and try again.",
  invalid_name: 'Enter your name.',
  invalid_email: 'Enter a valid email address.',
  invalid_company: 'Company is too long. Shorten it and try again.',
  invalid_pdf: 'Choose a PDF of 10 MB or less.',
  too_large: 'That PDF is over 10 MB. Send a smaller file.',
  consent_required:
    'Confirm that the signed agreement may be stored as section 15.8 describes.',
  verification_failed: 'Complete the verification check, then try again.',
  rate_limited: 'Too many uploads from this network. Wait a minute and try again.',
  unavailable: "Uploads aren't available right now. Your file was not stored.",
};

interface TurnstileApi {
  render(
    element: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      size: 'flexible';
      theme: 'auto';
      callback: (token: string) => void;
      'expired-callback': () => void;
      'error-callback': () => void;
    },
  ): string;
  remove(widgetId: string): void;
}

let turnstileLoad: Promise<TurnstileApi> | null = null;

/** The widget script loads once, and only after someone starts the form. */
function loadTurnstile(doc: Document): Promise<TurnstileApi> {
  const view = doc.defaultView as (Window & { turnstile?: TurnstileApi }) | null;
  if (view?.turnstile) return Promise.resolve(view.turnstile);
  if (turnstileLoad) return turnstileLoad;
  turnstileLoad = new Promise((resolve, reject) => {
    const script = doc.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.fetchPriority = 'low';
    script.onload = () =>
      view?.turnstile ? resolve(view.turnstile) : reject(new Error('turnstile'));
    script.onerror = () => reject(new Error('turnstile'));
    doc.head.appendChild(script);
  });
  turnstileLoad.catch(() => {
    turnstileLoad = null;
  });
  return turnstileLoad;
}

@Component({
  selector: 'app-nda',
  imports: [Icon, RouterLink],
  templateUrl: './nda.html',
  styleUrl: './nda.scss',
})
export class NdaPage {
  protected readonly icons = { download: downloadIcon, upload: uploadIcon };
  protected readonly version = NDA_TEMPLATE_VERSION;
  protected readonly pdfPath = NDA_PDF_PATH;
  protected readonly docxPath = NDA_DOCX_PATH;
  protected readonly nameMax = NDA_NAME_MAX;
  protected readonly companyMax = NDA_COMPANY_MAX;
  protected readonly day = formatNdaDay;

  private readonly document = inject(DOCUMENT);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly api = inject(NdaApi);
  private readonly injector = inject(Injector);
  private readonly widget = viewChild<ElementRef<HTMLElement>>('widget');
  private readonly doneHeading = viewChild<ElementRef<HTMLElement>>('doneHeading');
  private widgetId = '';
  private verificationStarted = false;

  readonly signerName = signal('');
  readonly signerEmail = signal('');
  readonly company = signal('');
  readonly consent = signal(false);
  readonly file = signal<File | null>(null);
  readonly token = signal('');
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly invalid = signal<string | null>(null);
  readonly status = signal('');
  readonly receipt = signal<NdaReceipt | null>(null);
  /** Set when the sitekey is missing, so a field error is not replaced by a config failure. */
  private readonly verification = signal<'pending' | 'ready' | 'unavailable'>('pending');

  constructor() {
    // Listeners stay out of the prerendered event list so this page does not add
    // another inline-script hash. The Content Security Policy line is already at
    // Cloudflare's 2000-character limit.
    afterNextRender(() => {
      const form = this.host.nativeElement.querySelector('form');
      form?.addEventListener('focusin', () => this.startVerification());
      form?.addEventListener('submit', (event: Event) => void this.submit(event));
      form?.querySelector('#nda-name')?.addEventListener('input', (event: Event) => {
        this.signerName.set(this.text(event));
      });
      form?.querySelector('#nda-email')?.addEventListener('input', (event: Event) => {
        this.signerEmail.set(this.text(event));
      });
      form?.querySelector('#nda-company')?.addEventListener('input', (event: Event) => {
        this.company.set(this.text(event));
      });
      form?.querySelector('#nda-file')?.addEventListener('change', (event: Event) => {
        this.chooseFile(event);
      });
      form?.querySelector('#nda-consent')?.addEventListener('change', (event: Event) => {
        this.consent.set(this.checked(event));
      });
    });
    inject(DestroyRef).onDestroy(() => {
      const api = (this.document.defaultView as (Window & { turnstile?: TurnstileApi }) | null)
        ?.turnstile;
      if (this.widgetId && api) api.remove(this.widgetId);
    });
  }

  protected text(event: Event): string {
    return event.target instanceof HTMLInputElement ? event.target.value : '';
  }
  protected checked(event: Event): boolean {
    return event.target instanceof HTMLInputElement && event.target.checked;
  }
  protected chooseFile(event: Event): void {
    const input = event.target instanceof HTMLInputElement ? event.target : null;
    this.file.set(input?.files?.[0] ?? null);
  }

  /** First focus in the form fetches the sitekey and renders Turnstile. Idle visits do not. */
  startVerification(): void {
    if (this.verificationStarted || this.receipt()) return;
    this.verificationStarted = true;
    void this.loadVerification();
  }

  private async loadVerification(): Promise<void> {
    this.status.set('Loading verification.');
    const config = await this.api.config();
    const host = this.widget()?.nativeElement;
    if (!config.ok || !config.value.sitekey || !host) {
      this.status.set('');
      this.verification.set('unavailable');
      return;
    }
    try {
      const turnstile = await loadTurnstile(this.document);
      host.replaceChildren();
      this.widgetId = turnstile.render(host, {
        sitekey: config.value.sitekey,
        action: NDA_TURNSTILE_ACTION,
        size: 'flexible',
        theme: 'auto',
        callback: (token) => this.token.set(token),
        'expired-callback': () => this.token.set(''),
        'error-callback': () => {
          this.token.set('');
          this.error.set(COPY.verification_failed);
        },
      });
      this.verification.set('ready');
      this.status.set('Verification is ready.');
    } catch {
      this.status.set('');
      this.verification.set('unavailable');
    }
  }

  async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy()) return;
    this.error.set(null);
    this.invalid.set(null);
    const name = cleanLabel(this.signerName(), NDA_NAME_MAX);
    if (!name) return this.reject('nda-name', COPY.invalid_name);
    const email = normalEmail(this.signerEmail());
    if (!email) return this.reject('nda-email', COPY.invalid_email);
    const companyRaw = this.company().trim();
    const company = companyRaw ? cleanLabel(companyRaw, NDA_COMPANY_MAX) : null;
    if (companyRaw && !company) return this.reject('nda-company', COPY.invalid_company);
    const file = this.file();
    if (!file || file.size < 5 || file.size > NDA_MAX_BYTES || !(await fileIsPdf(file)))
      return this.reject('nda-file', file && file.size > NDA_MAX_BYTES ? COPY.too_large : COPY.invalid_pdf);
    if (!this.consent()) return this.reject('nda-consent', COPY.consent_required);
    if (this.verification() === 'unavailable') return this.reject(null, COPY.unavailable);
    if (!this.token()) {
      this.startVerification();
      return this.reject(null, COPY.verification_failed);
    }

    const body = new FormData();
    body.set('signerName', name);
    body.set('signerEmail', email);
    body.set('company', company ?? '');
    body.set('consent', 'yes');
    body.set('cf-turnstile-response', this.token());
    body.set(
      'file',
      file.type === 'application/pdf' ? file : new File([file], 'signed-nda.pdf', { type: 'application/pdf' }),
    );
    this.busy.set(true);
    this.status.set('Uploading your signed agreement.');
    const result = await this.api.upload(body);
    this.busy.set(false);
    if (!result.ok) {
      this.status.set('');
      this.token.set('');
      this.error.set(COPY[result.error]);
      return;
    }
    this.status.set('');
    this.receipt.set(result.value);
    afterNextRender(() => this.doneHeading()?.nativeElement.focus(), { injector: this.injector });
  }

  private reject(field: string | null, message: string): void {
    this.invalid.set(field);
    this.error.set(message);
    this.status.set('');
    if (field) this.document.getElementById(field)?.focus();
  }
}

async function fileIsPdf(file: File): Promise<boolean> {
  if (file.type && file.type !== 'application/pdf' && file.type !== 'application/octet-stream')
    return false;
  const head = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
  return pdfMagicAt(head);
}
