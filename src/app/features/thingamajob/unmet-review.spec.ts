import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { describe, it, expect } from 'vitest';
import { UnmetReview, type ReviewedEvaluation } from './unmet-review';

const API = '/api/thingamajob/test/unmet-review';
const evaluation: ReviewedEvaluation = {
  attemptId: '00000000-0000-4000-8000-00000000000a',
  evaluatedAt: '2026-12-06T12:00:00.000Z',
  jobTitle: 'Senior UX Engineer',
  company: 'Fictional Co',
  policyVersion: 'canonical-jd-v11',
  internal: true,
  met: 4,
  unmet: [
    {
      requirementId: 'r2',
      requirement: 'Kubernetes operations',
      importance: 'required',
      outcome: 'NOT MET',
      basis: 'related_evidence_only',
      reasoning: 'Fictional reasoning.',
      materialGaps: ['cluster operations'],
      relatedTruths: [{ truthId: 't-1', statement: 'Fictional truth.', relation: 'context' }],
      label: null,
    },
  ],
};

function setup() {
  TestBed.configureTestingModule({
    imports: [UnmetReview],
    providers: [provideHttpClient(), provideHttpClientTesting()],
  });
  const fixture = TestBed.createComponent(UnmetReview);
  fixture.detectChanges();
  return { fixture, http: TestBed.inject(HttpTestingController), root: fixture.nativeElement as HTMLElement };
}
const settle = async (fixture: { detectChanges(): void; whenStable(): Promise<unknown> }) => {
  await fixture.whenStable();
  fixture.detectChanges();
};

describe('owner review of unmet requirements', () => {
  it('shows each unmet row with its basis, reasoning, related facts and an INTERNAL tag', async () => {
    const { fixture, http, root } = setup();
    http.expectOne(API).flush({
      evaluations: [evaluation],
      groups: [{ requirement: 'Kubernetes operations', count: 2, visitorCount: 1 }],
    });
    await settle(fixture);
    expect(root.querySelector('h1')?.textContent).toBe('Unmet requirements');
    expect(root.querySelector('h3')?.textContent).toBe('Senior UX Engineer at Fictional Co');
    expect(root.querySelector('.tag')?.textContent).toBe('INTERNAL QA run');
    expect(root.querySelector('.groups')?.textContent).toContain('2 evaluations (1 from visitors)');
    const row = root.querySelector('.row')!;
    expect(row.textContent).toContain('Only related evidence');
    expect(row.textContent).toContain('Fictional reasoning.');
    expect(row.querySelector('details li')?.textContent).toContain('Fictional truth.');
    // Every label choice is a native radio inside a labelled group.
    expect(row.querySelector('fieldset legend')?.textContent).toBe('Label');
    expect(row.querySelectorAll('input[type="radio"]')).toHaveLength(3);
    expect((row.querySelector('input[type="radio"]') as HTMLInputElement).checked).toBe(true);
  });

  it('saves a label, announces it once, and rolls back if the save fails', async () => {
    const { fixture, http, root } = setup();
    http.expectOne(API).flush({ evaluations: [evaluation], groups: [] });
    await settle(fixture);
    const [, missing, bad] = root.querySelectorAll<HTMLInputElement>('input[type="radio"]');
    missing.click();
    const save = http.expectOne(API + '/labels');
    expect(save.request.body).toEqual({
      attemptId: evaluation.attemptId,
      requirementId: 'r2',
      label: 'missing_fact',
    });
    save.flush({});
    await settle(fixture);
    expect(root.querySelector('[aria-live="polite"]')?.textContent).toBe('Saved as missing fact.');

    bad.click();
    http.expectOne(API + '/labels').flush({}, { status: 503, statusText: 'Unavailable' });
    await settle(fixture);
    expect(fixture.componentInstance.review().evaluations[0].unmet[0].label).toBe('missing_fact');
    expect(root.querySelector('[aria-live="polite"]')?.textContent).toBe(
      'The label was not saved. Try again.',
    );
  });

  it('tells another identity it has no access', async () => {
    const { fixture, http, root } = setup();
    http.expectOne(API).flush({ error: 'Access denied' }, { status: 403, statusText: 'Forbidden' });
    await settle(fixture);
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('Only the owner');
    expect(root.querySelector('.evaluation')).toBeNull();
  });
});
