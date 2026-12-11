import {
  afterNextRender,
  Component,
  ElementRef,
  inject,
  Injector,
  InjectionToken,
  input,
  signal,
  computed,
  viewChild,
  DestroyRef,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { Icon } from '../../components/icon/icon';
import { coffeeIcon } from '../../components/icon/icons/coffee';
import { loaderCircleIcon } from '../../components/icon/icons/loader-circle';
import { sendIcon } from '../../components/icon/icons/send';
import { CoffeeDrawerService } from '../coffee/coffee-drawer.service';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { withoutPersonalData } from '../../services/public-event-parameters';
import { PublicAnalytics } from '../../services/public-analytics';
import { saveBriefResume } from './download-brief-resume';
import { type EvaluationCard, type EvaluationStrength, HiringBrief } from './hiring-brief';
import { clipboardIcon } from '../../components/icon/icons/clipboard';
import { linkIcon } from '../../components/icon/icons/link';
import { rotateCcwIcon } from '../../components/icon/icons/rotate-ccw';
import { uploadIcon } from '../../components/icon/icons/upload';

export interface JdResult {
  evaluationId: string;
  state: 'complete';
  evaluatedAt: string;
  summary: string;
  card?: EvaluationCard;
}
function readCard(value: unknown): EvaluationCard | undefined {
  const card = value as Partial<EvaluationCard> | null;
  if (
    !card ||
    typeof card.verdict !== 'string' ||
    typeof card.met !== 'number' || !Number.isInteger(card.met) || card.met < 0 ||
    !Array.isArray(card.strengths) || typeof card.learnerNote !== 'string'
  ) return undefined;
  const strengths: EvaluationStrength[] = [];
  for (const item of card.strengths) {
    // The production client and Worker deploy separately.
    if (typeof item === 'string') {
      strengths.push({ text: item, why: null, evidence: [] });
      continue;
    }
    if (
      !item || typeof item.text !== 'string' ||
      (item.why !== null && typeof item.why !== 'string') || !Array.isArray(item.evidence) ||
      !item.evidence.every((link) =>
        link && typeof link.id === 'string' && typeof link.label === 'string' &&
        typeof link.href === 'string' && /^\/[a-z0-9/-]+$/.test(link.href),
      )
    ) return undefined;
    strengths.push(item);
  }
  return { ...card, verdict: card.verdict, met: card.met, learnerNote: card.learnerNote, strengths };
}
export interface PreparedJd {
  method: 'text' | 'url' | 'file';
  sourceLabel: string;
  jobDescription: string;
  notices: string[];
  removedLines: number;
  originalCharacters: number;
}
export const JD_EVALUATION_API = new InjectionToken<{
  input: string;
  evaluate: string;
  public?: boolean;
  resume?: string;
  share?: string;
}>('JD_EVALUATION_API', {
  providedIn: 'root',
  factory: () => ({
    input: '/api/thingamajob/test/jd-input',
    evaluate: '/api/thingamajob/test/evaluations',
  }),
});
@Component({
  selector: 'app-jd-evaluation',
  imports: [RouterLink, HiringBrief, Icon],
  templateUrl: './jd-evaluation.html',
  styleUrl: './jd-evaluation.scss',
})
export class JdEvaluation {
  /** Icons for this view's buttons (SCRUM-366). */
  protected readonly icons = {
    send: sendIcon,
    loader: loaderCircleIcon,
    coffee: coffeeIcon,
    paste: clipboardIcon,
    link: linkIcon,
    upload: uploadIcon,
    restart: rotateCcwIcon,
  };
  private readonly http = inject(HttpClient);
  private readonly api = inject(JD_EVALUATION_API);
  private readonly analytics = inject(PublicAnalytics);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private stopViewing: (() => void) | undefined;
  readonly showBackLink = input(true);
  readonly headingLevel = input(1);
  readonly showSampleLink = this.api.public === true;
  readonly sample = signal<typeof import('./sample-brief').SAMPLE_BRIEF | null>(null);
  readonly sampleStatus = signal('');
  private sampleLoading = false;
  private readonly sampleBrief = viewChild<HiringBrief>('sampleBrief');
  // Native typing can precede hydration on the prerendered widget.
  readonly jd = signal(
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
      .querySelector<HTMLTextAreaElement>('#job-description')?.value ?? '',
  );
  readonly mode = signal<'text' | 'url' | 'file'>('text');
  readonly url = signal('');
  readonly prepared = signal<PreparedJd | null>(null);
  private files: File[] = [];
  readonly fileName = signal('');
  readonly dropping = signal(false);
  readonly busy = signal(false);
  readonly result = signal<JdResult | null>(null);
  readonly status = signal('');
  readonly failed = signal(false);
  /** The AI provider is out of credit: show the fallback and offer a tip. */
  readonly outOfCredit = signal(false);
  protected readonly coffee = inject(CoffeeDrawerService);
  private readonly brief = viewChild(HiringBrief);
  readonly resultHeading = viewChild<ElementRef<HTMLElement>>('resultHeading');
  readonly tailoring = signal(false);
  readonly resumeStatus = signal('');
  readonly resumeFailed = signal(false);
  readonly canTailor = computed(() => !!this.api.resume && !!this.result());
  readonly canShare = computed(() => !!this.api.share && !!this.result()?.card);
  readonly shareUrl = signal('');
  readonly sharePending = signal(false);
  readonly shareManual = signal(false);
  readonly shareStatus = signal('');
  private readonly shareField = viewChild<ElementRef<HTMLInputElement>>('shareField');
  private attemptHeaders: Record<string, string> = {};
  async openSample(event: MouseEvent) {
    event.preventDefault();
    if (this.sampleLoading || this.busy()) return;
    if (this.sample()) {
      this.sampleBrief()?.verdictElement()?.focus();
      return;
    }
    this.sampleLoading = true;
    this.sampleStatus.set('');
    try {
      const { SAMPLE_BRIEF } = await import('./sample-brief');
      if (this.destroyRef.destroyed || this.busy()) return;
      this.sample.set(SAMPLE_BRIEF);
      // SCRUM-281: once per load; refocusing an open sample isn't a new open.
      this.analytics.track('thingamajob_sample_open', { location: 'page-content' });
      afterNextRender(
        () => this.sampleBrief()?.verdictElement()?.focus(),
        { injector: this.injector },
      );
    } catch {
      if (!this.destroyRef.destroyed) this.sampleStatus.set('The sample brief could not load. Try again.');
    } finally {
      this.sampleLoading = false;
    }
  }
  tryOwnJob() {
    this.sample.set(null);
    this.choose('text');
    afterNextRender(
      () => this.document.getElementById('job-description')?.focus(),
      { injector: this.injector },
    );
  }
  private reset() {
    this.stopViewing?.();
    this.clearShare();
    this.prepared.set(null);
    this.result.set(null);
    this.status.set('');
    this.failed.set(false);
  }
  edit(event: Event) {
    this.jd.set((event.target as HTMLTextAreaElement).value);
    this.reset();
  }
  choose(method: 'text' | 'url' | 'file') {
    if (method === this.mode()) return;
    if (this.api.public)
      this.analytics.track('evaluation_input_selected', {
        location: 'page-content',
        input_method: method,
      });
    this.mode.set(method);
    this.reset();
  }
  selectFile(event: Event) {
    this.useFiles([...((event.target as HTMLInputElement).files ?? [])]);
  }
  dragOver(event: DragEvent) {
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    this.dropping.set(true);
  }
  /** Progressive enhancement: dropping a document on the paste box switches to file input. */
  drop(event: DragEvent) {
    const files = [...(event.dataTransfer?.files ?? [])];
    this.dropping.set(false);
    if (!files.length) return;
    event.preventDefault();
    this.choose('file');
    this.useFiles(files);
  }
  /** Clear the answer and return focus to the paste box for the next job. */
  startOver() {
    this.reset();
    this.jd.set('');
    this.url.set('');
    this.useFiles([], false);
    this.resumeStatus.set('');
    this.mode.set('text');
    setTimeout(() => this.document.getElementById('job-description')?.focus());
  }
  /** One document, or up to four screenshots of a posting whose text can't be copied (LinkedIn on mobile). */
  private useFiles(files: File[], track = true) {
    this.files = files;
    this.fileName.set(files.length > 1 ? files.length + ' screenshots' : (files[0]?.name ?? ''));
    this.reset();
    if (!track) return;
    const screenshots = files.every((file) => /\.(png|jpe?g|webp)$/i.test(file.name));
    if (
      this.api.public &&
      files.length &&
      (screenshots
        ? files.length <= 4
        : files.length === 1 &&
          files[0].size <= 1000000 &&
          /\.(txt|md|markdown|html|htm|docx)$/i.test(files[0].name))
    )
      this.analytics.track('evaluation_file_selected', {
        location: 'page-content',
        input_method: 'file',
      });
  }
  editUrl(event: Event) {
    this.url.set((event.target as HTMLInputElement).value);
    this.reset();
  }
  useText() {
    const extracted = this.prepared()?.jobDescription;
    if (extracted) this.jd.set(extracted);
    this.choose('text');
  }
  /** SCRUM-197 (James's direction): GA gets the posting's identity, the score and the full
   * job text (personal data removed), split at GA's 100-character value limit and joined by evaluation id. */
  private sendJob(result: JdResult, jobDescription: string) {
    const card = result.card;
    const evaluation_id = result.evaluationId;
    this.analytics.track('evaluation_job_details', {
      location: 'page-content',
      evaluation_id,
      job_title: withoutPersonalData(card?.jobTitle ?? '').slice(0, 100),
      company: withoutPersonalData(card?.company ?? '').slice(0, 100),
      met: card?.met ?? 0,
    });
    const characters = Array.from(withoutPersonalData(jobDescription));
    const chunk_count = Math.ceil(characters.length / 100);
    for (let chunk_index = 0; chunk_index < chunk_count; chunk_index++)
      this.analytics.track('evaluation_job_text', {
        location: 'page-content',
        evaluation_id,
        chunk_index,
        chunk_count,
        job_text: characters.slice(chunk_index * 100, chunk_index * 100 + 100).join(''),
      });
  }
  private failure(error: unknown, fallback: string) {
    if (error instanceof HttpErrorResponse && error.status === 403) {
      if (this.api.public)
        return 'That request was not accepted. Your job description is still here. Reload the page, then try again.';
      this.jd.set('');
      this.url.set('');
      this.useFiles([], false);
      return 'Your session no longer has access. Sign in again.';
    }
    if (error instanceof HttpErrorResponse && error.error?.unavailable === 'out_of_credit') {
      this.outOfCredit.set(true);
      if (typeof error.error.error === 'string') return error.error.error;
    }
    if (error instanceof HttpErrorResponse && typeof error.error?.error === 'string')
      return (
        error.error.error +
        (typeof error.error.evaluationId === 'string'
          ? ' Reference: ' + error.error.evaluationId
          : '')
      );
    return fallback;
  }
  async evaluate(event: Event) {
    event.preventDefault();
    if (this.busy()) return;
    this.sample.set(null);
    this.clearShare();
    this.busy.set(true);
    this.failed.set(false);
    this.outOfCredit.set(false);
    this.result.set(null);
    this.stopViewing?.();
    const method = this.prepared()?.method ?? this.mode();
    const headers = this.api.public
      ? this.analytics.beginEvaluation(method)
      : { 'Idempotency-Key': crypto.randomUUID() };
    this.attemptHeaders = headers;
    this.resumeStatus.set('');
    this.resumeFailed.set(false);
    this.status.set('Reading the posting…');
    const checking = setTimeout(
      () => this.status.set("Checking each requirement against James's career record…"),
      4000,
    );
    const writing = setTimeout(() => this.status.set('Writing your brief…'), 22000);
    const stopProgress = () => {
      clearTimeout(checking);
      clearTimeout(writing);
    };
    const unregisterProgress = this.destroyRef.onDestroy(stopProgress);
    let stage: 'input' | 'evaluation' = this.prepared() ? 'evaluation' : 'input';
    try {
      if (!this.prepared()) {
        let body: object;
        if (this.mode() === 'file') {
          if (!this.files.length) throw new Error('Choose a file.');
          const form = new FormData();
          for (const file of this.files) form.append('file', file);
          body = form;
        } else
          body =
            this.mode() === 'url'
              ? { method: 'url', url: this.url() }
              : { method: 'text', text: this.jd() };
        this.prepared.set(
          await firstValueFrom(this.http.post<PreparedJd>(this.api.input, body, { headers })),
        );
      }
      if (stage === 'input' && this.api.public)
        this.analytics.track('evaluation_input_prepared', {
          location: 'page-content',
          input_method: method,
        });
      stage = 'evaluation';
      const result = await firstValueFrom(
        this.http.post<JdResult>(
          this.api.evaluate,
          { jobDescription: this.prepared()!.jobDescription },
          { headers },
        ),
      );
      if (
        result.state !== 'complete' ||
        typeof result.summary !== 'string' ||
        !result.summary.trim()
      )
        throw new Error('Incomplete result');
      result.card = readCard(result.card);
      if (!result.card && this.api.public) throw new Error('Missing public brief');
      this.result.set(result);
      if (this.api.public) {
        this.analytics.track('evaluation_completed', {
          location: 'page-content',
          input_method: method,
        });
        this.sendJob(result, this.prepared()!.jobDescription);
      }
      this.status.set('');
      setTimeout(() => {
        if (this.destroyRef.destroyed || this.result() !== result) return;
        const heading = this.brief()?.verdictElement() ?? this.resultHeading()?.nativeElement;
        heading?.focus();
        if (!this.api.public || !heading || typeof IntersectionObserver === 'undefined') return;
        let viewed = false;
        const visible = () => {
          if (viewed || this.result() !== result || this.destroyRef.destroyed) return;
          const bounds = heading.getBoundingClientRect();
          if (
            this.document.visibilityState !== 'hidden' &&
            bounds.bottom > 0 &&
            bounds.top < (this.document.defaultView?.innerHeight ?? 0)
          ) {
            viewed = true;
            this.analytics.track('evaluation_result_viewed', {
              location: 'page-content',
              input_method: method,
            });
            this.stopViewing?.();
          }
        };
        const observer = new IntersectionObserver(visible);
        observer.observe(heading);
        this.document.addEventListener('visibilitychange', visible);
        this.stopViewing = () => {
          observer.disconnect();
          this.document.removeEventListener('visibilitychange', visible);
        };
        this.destroyRef.onDestroy(this.stopViewing);
      });
    } catch (error) {
      if (this.api.public)
        this.analytics.track('evaluation_failed', {
          location: 'page-content',
          input_method: method,
          failure_stage: stage,
        });
      this.failed.set(true);
      this.status.set(
        this.failure(
          error,
          'Thingamajob is busy right now. Your job description is still here. Please try again in a minute.',
        ),
      );
    } finally {
      stopProgress();
      if (!this.destroyRef.destroyed) unregisterProgress();
      this.busy.set(false);
    }
  }
  private clearShare() {
    this.shareUrl.set('');
    this.shareManual.set(false);
    this.shareStatus.set('');
  }
  async copyShare() {
    const current = this.result();
    if (!this.api.share || !current?.card || this.sharePending()) return;
    this.sharePending.set(true);
    this.shareStatus.set('');
    try {
      let url = this.shareUrl();
      if (!url) {
        const shared = await firstValueFrom(
          this.http.post<{ url: string }>(this.api.share, {}, { headers: this.attemptHeaders }),
        );
        if (this.result() !== current || this.destroyRef.destroyed) return;
        url = shared.url;
        const briefUrl = this.document.location.origin === 'https://api-test.djamespoer.com'
          ? /^https:\/\/api-test\.djamespoer\.com\/test\/thingamajob\/brief\/[\w-]{22}$/
          : /^https:\/\/djamespoer\.com\/thingamajob\/brief\/[\w-]{22}$/;
        if (!briefUrl.test(url))
          throw new Error('Invalid brief URL');
        this.shareUrl.set(url);
      }
      try {
        await this.document.defaultView!.navigator.clipboard.writeText(url);
        if (this.result() === current && !this.destroyRef.destroyed) this.shared('clipboard');
      } catch {
        if (this.result() !== current || this.destroyRef.destroyed) return;
        this.shareManual.set(true);
        afterNextRender(() => {
          const field = this.shareField()?.nativeElement;
          field?.focus();
          field?.select();
        }, { injector: this.injector });
      }
    } catch {
      if (this.result() === current && !this.destroyRef.destroyed)
        this.shareStatus.set('The link could not be created. Please try again.');
    } finally {
      this.sharePending.set(false);
    }
  }
  manualShare(event: ClipboardEvent) {
    const field = this.shareField()?.nativeElement;
    if (!field) return;
    if (event.clipboardData) {
      event.clipboardData.setData('text/plain', field.value);
      event.preventDefault();
    } else if (field.selectionStart !== 0 || field.selectionEnd !== field.value.length) {
      return;
    }
    this.shared('manual');
  }
  private shared(method: 'clipboard' | 'manual') {
    this.shareStatus.set('Link copied. Anyone with it can view this brief for 90 days.');
    this.analytics.track('brief_share', { location: 'page-content', method });
  }
  /** SCRUM-194: the server builds the PDF from the completed evaluation; the browser saves it. */
  async downloadResume() {
    if (!this.api.resume || this.tailoring()) return;
    this.tailoring.set(true);
    this.resumeFailed.set(false);
    this.resumeStatus.set('Building a résumé for this job from James’s verified experience…');
    try {
      const response = await firstValueFrom(
        this.http.post(
          this.api.resume,
          {},
          { headers: this.attemptHeaders, observe: 'response', responseType: 'blob' },
        ),
      );
      const name = await saveBriefResume(this.document, response);
      this.resumeStatus.set('Your tailored résumé has downloaded: ' + name);
      this.analytics.track('resume_download', {
        location: 'page-content',
        asset_name: 'tailored',
        resume_id: 'tailored',
        surface: 'widget',
      });
    } catch {
      this.resumeFailed.set(true);
      this.resumeStatus.set(
        'The résumé could not be built right now. Please try again in a minute.',
      );
    } finally {
      this.tailoring.set(false);
    }
  }
}
