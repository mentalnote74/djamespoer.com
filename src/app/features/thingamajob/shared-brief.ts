import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  catchError,
  distinctUntilChanged,
  firstValueFrom,
  map,
  of,
  startWith,
  switchMap,
  tap,
} from 'rxjs';
import { PublicAnalytics } from '../../services/public-analytics';
import { type EvaluationCard, HiringBrief } from './hiring-brief';
import { saveBriefResume } from './download-brief-resume';

interface SharedBriefResponse {
  card: EvaluationCard;
  jobTitle: string;
  company: string;
  createdAt: string;
  expiresAt: string;
  resumeAvailable: boolean;
}
type BriefView =
  | { state: 'loading' | 'expired' | 'unavailable' }
  | { state: 'active'; brief: SharedBriefResponse; token: string };

const genericTitle = 'Hiring brief | D. James Poer';
const formatDate = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'long',
  timeZone: 'America/New_York',
});

@Component({
  selector: 'app-shared-brief',
  imports: [HiringBrief, RouterLink],
  templateUrl: './shared-brief.html',
  styleUrl: './shared-brief.scss',
})
export class SharedBrief {
  private readonly route = inject(ActivatedRoute);
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly title = inject(Title);
  private readonly analytics = inject(PublicAnalytics);
  readonly tailoring = signal(false);
  readonly resumeStatus = signal('');
  readonly resumeFailed = signal(false);
  readonly view = toSignal(
    this.route.paramMap.pipe(
      map((parameters) => parameters.get('token') ?? ''),
      distinctUntilChanged(),
      switchMap((token) => {
        this.resumeStatus.set('');
        this.resumeFailed.set(false);
        if (!/^[\w-]{22}$/.test(token)) return of<BriefView>({ state: 'expired' });
        return this.http.get<SharedBriefResponse>('/test/thingamajob/brief/' + token).pipe(
          map((brief): BriefView => ({ state: 'active', brief, token })),
          catchError((error: unknown) =>
            of<BriefView>({
              state:
                error instanceof HttpErrorResponse && error.status === 404
                  ? 'expired'
                  : 'unavailable',
            }),
          ),
          startWith<BriefView>({ state: 'loading' }),
        );
      }),
      tap((view) => {
        const role =
          view.state === 'active' && view.brief.jobTitle
            ? [view.brief.jobTitle, view.brief.company].filter(Boolean).join(' at ')
            : '';
        this.title.setTitle(role ? 'Hiring brief: ' + role + ' | D. James Poer' : genericTitle);
        if (view.state === 'active' || view.state === 'expired')
          this.analytics.track('brief_open', { location: 'page-content', state: view.state });
      }),
    ),
    { initialValue: { state: 'loading' } as BriefView },
  );

  date(value: string): string {
    return formatDate.format(new Date(value));
  }

  link(token: string): string {
    return 'https://djamespoer.com/thingamajob/brief/' + token;
  }

  async downloadResume(token: string) {
    if (this.tailoring()) return;
    this.tailoring.set(true);
    this.resumeFailed.set(false);
    this.resumeStatus.set('Building a résumé for this job from James’s verified experience…');
    try {
      const response = await firstValueFrom(
        this.http.get('/test/thingamajob/brief/' + token + '/resume', {
          observe: 'response',
          responseType: 'blob',
        }),
      );
      const view = this.view();
      if (this.destroyRef.destroyed || view.state !== 'active' || view.token !== token) return;
      const name = await saveBriefResume(this.document, response);
      this.resumeStatus.set('Your tailored résumé has downloaded: ' + name);
      this.analytics.track('resume_download', {
        location: 'page-content',
        asset_name: 'tailored',
        resume_id: 'tailored',
        surface: 'brief',
      });
    } catch {
      const view = this.view();
      if (!this.destroyRef.destroyed && view.state === 'active' && view.token === token) {
        this.resumeFailed.set(true);
        this.resumeStatus.set(
          'The résumé could not be built right now. Please try again in a minute.',
        );
      }
    } finally {
      this.tailoring.set(false);
    }
  }
}
