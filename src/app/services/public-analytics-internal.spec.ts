import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, it, expect } from 'vitest';
import { PublicAnalytics } from './public-analytics';
import { INTERNAL_BROWSER_KEY } from './analytics-preferences';

// SCRUM-282: QA browsers tag their evaluations so James's review doesn't count them as visitors.
describe('evaluation requests from INTERNAL browsers', () => {
  afterEach(() => localStorage.removeItem(INTERNAL_BROWSER_KEY));
  const headers = () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    return TestBed.inject(PublicAnalytics).beginEvaluation('text');
  };

  it('carries X-TAMJ-Internal when the browser is marked INTERNAL', () => {
    localStorage.setItem(INTERNAL_BROWSER_KEY, '1');
    expect(headers()['X-TAMJ-Internal']).toBe('1');
  });

  it('sends no internal header from an ordinary visitor browser', () => {
    expect(headers()).not.toHaveProperty('X-TAMJ-Internal');
  });
});
