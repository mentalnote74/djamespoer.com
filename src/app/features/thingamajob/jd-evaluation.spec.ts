import { CoffeeDrawerService } from '../coffee/coffee-drawer.service';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { describe, it, expect, vi } from 'vitest';
import { PublicAnalytics } from '../../services/public-analytics';
import { JdEvaluation, JD_EVALUATION_API } from './jd-evaluation';

describe('one-action JD evaluator', () => {
  function setup() {
    TestBed.configureTestingModule({
      imports: [JdEvaluation],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: JD_EVALUATION_API,
          useValue: {
            input: '/test/thingamajob/jd-input',
            evaluate: '/test/thingamajob/evaluate',
            public: true,
            share: '/test/thingamajob/share',
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(JdEvaluation);
    fixture.detectChanges();
    return {
      fixture,
      http: TestBed.inject(HttpTestingController),
      component: fixture.componentInstance,
    };
  }
  const prepared = (text: string) => ({
    method: 'text',
    sourceLabel: 'Pasted text',
    jobDescription: text,
    notices: [],
    removedLines: 0,
    originalCharacters: text.length,
  });
  it('tracks clipboard sharing and only reports manual sharing on copy', async () => {
    const { component, fixture, http } = setup();
    const track = vi.spyOn(TestBed.inject(PublicAnalytics), 'track');
    const url = 'https://djamespoer.com/thingamajob/brief/' + 'a'.repeat(22);
    const clipboard = { writeText: vi.fn().mockResolvedValue(undefined) };
    const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: clipboard });
    try {
      component.result.set({
        evaluationId: 'fixture',
        evaluatedAt: '2026-12-06',
        state: 'complete',
        summary: 'Fixture summary.',
        card: { verdict: 'Yes, James can do this job.', met: 0, strengths: [], learnerNote: 'Fixture.' },
      });
      fixture.detectChanges();
      const sharing = component.copyShare();
      http.expectOne('/test/thingamajob/share').flush({ url });
      await sharing;
      expect(clipboard.writeText).toHaveBeenCalledWith(url);
      expect(track).toHaveBeenCalledWith('brief_share', { location: 'page-content', method: 'clipboard' });

      clipboard.writeText.mockRejectedValueOnce(new Error('Clipboard unavailable'));
      track.mockClear();
      await component.copyShare();
      fixture.detectChanges();
      expect(track).not.toHaveBeenCalledWith('brief_share', expect.anything());
      const field = fixture.nativeElement.querySelector('#brief-share-url') as HTMLInputElement;
      expect(field.readOnly).toBe(true);
      expect(field.value).toBe(url);
      const setData = vi.fn();
      component.manualShare({ clipboardData: { setData }, preventDefault: vi.fn() } as unknown as ClipboardEvent);
      expect(setData).toHaveBeenCalledWith('text/plain', url);
      expect(track).toHaveBeenCalledWith('brief_share', { location: 'page-content', method: 'manual' });
      http.expectNone('/test/thingamajob/share');
    } finally {
      if (original) Object.defineProperty(navigator, 'clipboard', original);
      else Reflect.deleteProperty(navigator, 'clipboard');
    }
  });

  it('one Evaluate normalizes then evaluates, rendering the public brief as text', async () => {
    const { fixture, http, component } = setup();
    component.jd.set('A complete fictional job description.');
    const pending = component.evaluate(new Event('submit'));
    const intake = http.expectOne('/test/thingamajob/jd-input');
    const attempt = intake.request.headers.get('Idempotency-Key');
    const session = intake.request.headers.get('X-TAMJ-Session');
    expect(attempt).toMatch(/^[a-f0-9-]{36}$/);
    expect(session).toMatch(/^[a-f0-9-]{36}$/);
    expect(intake.request.headers.get('X-TAMJ-Method')).toBe('text');
    intake.flush(prepared('Normalized fictional job description.'));
    await Promise.resolve();
    const request = http.expectOne('/test/thingamajob/evaluate');
    expect(request.request.headers.get('Idempotency-Key')).toBe(attempt);
    expect(request.request.headers.get('X-TAMJ-Session')).toBe(session);
    expect(request.request.body).toEqual({
      jobDescription: 'Normalized fictional job description.',
    });
    request.flush({
      state: 'complete',
      evaluationId: 'fixture',
      evaluatedAt: '2026-10-20',
      summary: 'Private summary must not render.',
      card: {
        verdict: 'Yes, James can do this job.',
        met: 1,
        strengths: ['<img src=x> is literal text.'],
        learnerNote: 'He learned on the job.',
      },
      requirements: [{ evidence: 'Internal detail must not render.' }],
    });
    await pending;
    fixture.detectChanges();
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelectorAll('app-hiring-brief')).toHaveLength(1);
    expect(root.textContent).toContain('<img src=x> is literal text.');
    expect(root.textContent).not.toContain('Private summary must not render.');
    expect(root.textContent).not.toContain('Internal detail must not render');
    expect(root.querySelector('img')).toBeNull();
    expect(root.querySelector('#prepared-jd')).toBeNull();
    expect(root.querySelector('textarea')?.labels?.length).toBe(1);
    http.verify();
  });
  it('out of AI credit shows the fallback and a tip button that opens the coffee drawer', async () => {
    const { fixture, http, component } = setup();
    component.jd.set('A complete fictional job description.');
    const pending = component.evaluate(new Event('submit'));
    http
      .expectOne('/test/thingamajob/jd-input')
      .flush(prepared('Normalized fictional job description.'));
    await Promise.resolve();
    http.expectOne('/test/thingamajob/evaluate').flush(
      {
        error: 'Thingamajob has used up its AI budget for now.',
        evaluationId: 'jd-credit',
        unavailable: 'out_of_credit',
      },
      { status: 503, statusText: 'Unavailable' },
    );
    await pending;
    expect(component.outOfCredit()).toBe(true);
    expect(component.status()).toBe('Thingamajob has used up its AI budget for now.');
    fixture.detectChanges();
    const tip = fixture.nativeElement.querySelector('.out-of-credit button') as HTMLButtonElement;
    expect(tip.textContent).toContain('Leave a tip');
    expect(tip.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    tip.click();
    expect(TestBed.inject(CoffeeDrawerService).opened()).toBe(true);
    http.verify();
  });
  it('quota failure retains input and normalized text, with explicit retry and no cached success', async () => {
    const { fixture, http, component } = setup();
    component.jd.set('A complete fictional job description.');
    let pending = component.evaluate(new Event('submit'));
    http
      .expectOne('/test/thingamajob/jd-input')
      .flush(prepared('Normalized fictional job description.'));
    await Promise.resolve();
    http.expectOne('/test/thingamajob/evaluate').flush(
      {
        error:
          'Evaluation is temporarily unavailable. Your input is retained. Please try again later.',
        evaluationId: 'jd-support',
      },
      { status: 503, statusText: 'Unavailable' },
    );
    await pending;
    expect(component.result()).toBeNull();
    expect(component.jd()).not.toBe('');
    expect(component.prepared()?.jobDescription).toContain('Normalized');
    expect(component.status()).toContain('Reference: jd-support');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.evaluation-summary')).toBeNull();
    pending = component.evaluate(new Event('submit'));
    http.expectNone('/test/thingamajob/jd-input');
    http
      .expectOne('/test/thingamajob/evaluate')
      .flush({ error: 'Try later.' }, { status: 503, statusText: 'Unavailable' });
    await pending;
    expect(component.result()).toBeNull();
    http.verify();
  });
  it('URL failure retains URL; File follows the same one-action flow and can recover to text', async () => {
    const { fixture, http, component } = setup();
    component.choose('url');
    component.url.set('https://example.org/job');
    let pending = component.evaluate(new Event('submit'));
    const request = http.expectOne('/test/thingamajob/jd-input');
    expect(request.request.body).toEqual({ method: 'url', url: component.url() });
    request.flush(
      { error: 'The page requires sign-in. Paste text instead.' },
      { status: 400, statusText: 'Bad Request' },
    );
    await pending;
    fixture.detectChanges();
    expect(component.url()).toBe('https://example.org/job');
    expect(fixture.nativeElement.textContent).toContain('Use pasted text instead');
    http.expectNone('/test/thingamajob/evaluate');
    http.verify();
  });
  it('file intake chains evaluation without preview and preserves extracted text on failure', async () => {
    const { http, component } = setup();
    component.choose('file');
    const file = new File(['Fictional job description for unit verification.'], 'job.txt');
    component.selectFile({ target: { files: [file] } } as unknown as Event);
    const pending = component.evaluate(new Event('submit'));
    const upload = http.expectOne('/test/thingamajob/jd-input');
    expect((upload.request.body as FormData).get('file')).toBe(file);
    upload.flush(prepared('Fictional extracted job description.'));
    await Promise.resolve();
    http
      .expectOne('/test/thingamajob/evaluate')
      .flush({ error: 'Temporarily unavailable.' }, { status: 503, statusText: 'Unavailable' });
    await pending;
    component.useText();
    expect(component.mode()).toBe('text');
    expect(component.jd()).toBe('Fictional extracted job description.');
    http.verify();
  });
  it('uploads several screenshots of one posting together', () => {
    const { http, component } = setup();
    component.choose('file');
    const shots = [new File(['a'], 'IMG_1.PNG'), new File(['b'], 'IMG_2.PNG')];
    component.selectFile({ target: { files: shots } } as unknown as Event);
    expect(component.fileName()).toBe('2 screenshots');
    void component.evaluate(new Event('submit'));
    const upload = http.expectOne('/test/thingamajob/jd-input');
    expect((upload.request.body as FormData).getAll('file')).toEqual(shots);
  });
});
