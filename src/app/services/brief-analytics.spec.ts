import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { By } from '@angular/platform-browser';
import { describe, it, expect, vi } from 'vitest';
import { publicEventParameters } from './public-event-parameters';
import { PublicAnalytics, publicPath } from './public-analytics';
import { PublicTrack } from './public-track';
import { HiringBrief } from '../features/thingamajob/hiring-brief';

// SCRUM-281: hiring-brief events carry finite values only.
describe('hiring-brief analytics events', () => {
  it.each([
    ['brief_contact', { surface: 'sample' }],
    ['brief_share', { method: 'manual' }],
    ['brief_open', { state: 'active' }],
    ['thingamajob_sample_open', {}],
  ] as const)('passes %s with its allowlisted value', (event, value) => {
    expect(publicEventParameters(event, { location: 'page-content', ...value }, publicPath)).toEqual(
      { location: 'page-content', ...value },
    );
  });

  it.each([
    ['brief_contact', { surface: 'email' }],
    ['brief_share', { method: 'https://djamespoer.com/brief/private' }],
    ['brief_open', { state: 'deleted' }],
    ['resume_download', { asset_name: 'tailored', resume_id: 'tailored', surface: 'inbox' }],
  ] as const)('drops %s with a value outside the allowlist', (event, value) => {
    expect(
      publicEventParameters(event, { location: 'page-content', ...value } as never, publicPath),
    ).toBeNull();
  });

  it('keeps the brief surface on a résumé download and leaves site downloads without one', () => {
    const tailored = { asset_name: 'tailored', resume_id: 'tailored' } as const;
    expect(
      publicEventParameters(
        'resume_download',
        { location: 'page-content', ...tailored, surface: 'widget' },
        publicPath,
      ),
    ).toEqual({ location: 'page-content', ...tailored, surface: 'widget' });
    expect(
      publicEventParameters(
        'resume_download',
        { location: 'page-content', asset_name: 'public-current', resume_id: 'public-current' },
        publicPath,
      ),
    ).not.toHaveProperty('surface');
  });

  it('counts "Email James about this role" once as brief_contact, not as a site contact', () => {
    const track = vi.fn();
    TestBed.configureTestingModule({
      imports: [HiringBrief],
      providers: [provideRouter([]), { provide: PublicAnalytics, useValue: { track } }],
    });
    const fixture = TestBed.createComponent(HiringBrief);
    fixture.componentRef.setInput('card', {
      verdict: 'Yes, James can do this job.',
      met: 1,
      strengths: [],
      learnerNote: 'He learned on the job.',
    });
    fixture.detectChanges();
    const email = fixture.debugElement
      .queryAll(By.directive(PublicTrack))
      .find((link) => link.nativeElement.href.startsWith('mailto:'))!;
    email.injector
      .get(PublicTrack)
      .activate({ isTrusted: true, type: 'click', button: 0 } as MouseEvent);
    expect(track).toHaveBeenCalledExactlyOnceWith(
      'brief_contact',
      { location: 'page-content', surface: 'widget' },
      expect.any(String),
    );
  });
});
