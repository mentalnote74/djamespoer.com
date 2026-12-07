import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { PublicAnalytics } from '../../services/public-analytics';
import { SharedBrief } from './shared-brief';

it('renders the read-only surface and tracks active and expired views without token parameters', () => {
  const token = 'a'.repeat(22);
  const expired = 'b'.repeat(22);
  const params = new BehaviorSubject(convertToParamMap({ token }));
  const track = vi.fn();
  TestBed.configureTestingModule({
    imports: [SharedBrief],
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: ActivatedRoute, useValue: { paramMap: params } },
      { provide: PublicAnalytics, useValue: { track } },
    ],
  });
  const fixture = TestBed.createComponent(SharedBrief);
  const http = TestBed.inject(HttpTestingController);
  http.expectOne('/test/thingamajob/brief/' + token).flush({
    card: {
      verdict: 'Yes, James can do this job.',
      met: 1,
      jobTitle: 'Engineer',
      company: 'Example',
      strengths: [{ text: 'Build accessible apps', why: null, evidence: [] }],
      learnerNote: 'Fictional note.',
    },
    jobTitle: 'Engineer',
    company: 'Example',
    createdAt: '2026-12-06T12:00:00Z',
    expiresAt: '2027-03-06T12:00:00Z',
    resumeAvailable: true,
  });
  fixture.detectChanges();
  const root: HTMLElement = fixture.nativeElement;
  expect(root.querySelector('app-hiring-brief')).not.toBeNull();
  expect(root.textContent).toContain('Check a different job');
  expect(root.textContent).not.toContain('Copy link');
  expect(TestBed.inject(Title).getTitle()).toBe(
    'Hiring brief: Engineer at Example | D. James Poer',
  );
  params.next(convertToParamMap({ token: expired }));
  http
    .expectOne('/test/thingamajob/brief/' + expired)
    .flush(null, { status: 404, statusText: 'Not found' });
  fixture.detectChanges();
  expect(root.textContent).toContain('This brief is no longer available. Briefs last 90 days.');
  expect(track.mock.calls).toEqual([
    ['brief_open', { location: 'page-content', state: 'active' }],
    ['brief_open', { location: 'page-content', state: 'expired' }],
  ]);
  http.verify();
});
