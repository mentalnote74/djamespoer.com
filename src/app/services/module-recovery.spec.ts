import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { NavigationError } from '@angular/router';
import {
  COOKIE_RETRY_KEY,
  GREETING_RETRY_KEY,
  ModuleRecovery,
  isModuleLoadFailure,
} from './module-recovery';

describe('deployment module recovery', () => {
  const missing = new TypeError(
    'Failed to fetch dynamically imported module: https://portfolio.test/chunk-old.js',
  );
  let view: {
    location: {
      origin: string;
      pathname: string;
      assign: ReturnType<typeof vi.fn>;
      reload: ReturnType<typeof vi.fn>;
    };
    navigator: { onLine: boolean };
    sessionStorage: Storage;
  };
  beforeEach(() => {
    sessionStorage.clear();
    view = {
      location: { origin: 'https://portfolio.test', pathname: '/c-r4v8', assign: vi.fn(), reload: vi.fn() },
      navigator: { onLine: true },
      sessionStorage,
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: DOCUMENT, useValue: { baseURI: 'https://portfolio.test/', defaultView: view } },
      ],
    });
  });
  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });
  it('recognizes module failures without treating arbitrary application or fetch errors as stale builds', () => {
    expect(isModuleLoadFailure(missing)).toBe(true);
    expect(isModuleLoadFailure({ cause: missing })).toBe(true);
    expect(isModuleLoadFailure(new Error('Importing a module script failed.'))).toBe(true);
    for (const error of [
      null,
      new Error('Failed to fetch'),
      new Error('Unknown route'),
      { code: 750 },
    ])
      expect(isModuleLoadFailure(error)).toBe(false);
  });
  it('continues to the intended same-origin destination with a bounded full-document request', () => {
    const recovery = TestBed.inject(ModuleRecovery);
    recovery.navigationFailed(new NavigationError(1, '/about?view=full#evidence', missing));
    expect(view.location.assign).toHaveBeenCalledWith(
      'https://portfolio.test/about?view=full#evidence',
    );
    recovery.navigationFailed(new NavigationError(2, '/engineering', missing));
    expect(view.location.assign).toHaveBeenCalledTimes(1);
    expect(recovery.routeFailure()).toBe('https://portfolio.test/engineering');
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 120001);
    recovery.navigationFailed(new NavigationError(3, '/engineering', missing));
    expect(view.location.assign).toHaveBeenCalledTimes(2);
  });
  it('does not auto-reload for unrelated errors, offline browsing, or external destinations', () => {
    const recovery = TestBed.inject(ModuleRecovery);
    recovery.navigationFailed(new NavigationError(1, '/about', new Error('API failed')));
    recovery.navigationFailed(new NavigationError(2, 'https://external.test/', missing));
    expect(recovery.routeFailure()).toBeNull();
    view.navigator.onLine = false;
    recovery.navigationFailed(new NavigationError(3, '/about', missing));
    expect(view.location.assign).not.toHaveBeenCalled();
    expect(recovery.routeFailure()).toBe('https://portfolio.test/about');
  });
  it('restores greeting intent on reload, sharing the same loop guard with route recovery', () => {
    const recovery = TestBed.inject(ModuleRecovery);
    recovery.greetingFailed();
    expect(sessionStorage.getItem(GREETING_RETRY_KEY)).toBe('1');
    expect(view.location.reload).toHaveBeenCalledTimes(1);
    recovery.greetingFailed();
    recovery.navigationFailed(new NavigationError(1, '/about', missing));
    expect(view.location.reload).toHaveBeenCalledTimes(1);
    expect(view.location.assign).not.toHaveBeenCalled();
  });
  it('reopens the Cookie Jar with its original intent and shares the route/greeting retry limit', () => {
    const recovery = TestBed.inject(ModuleRecovery);
    recovery.cookiesFailed(true);
    expect(sessionStorage.getItem(COOKIE_RETRY_KEY)).toBe('settings');
    expect(view.location.reload).toHaveBeenCalledTimes(1);
    recovery.cookiesFailed(true);
    recovery.greetingFailed();
    recovery.navigationFailed(new NavigationError(1, '/about', missing));
    expect(view.location.reload).toHaveBeenCalledTimes(1);
    expect(view.location.assign).not.toHaveBeenCalled();
  });
  it('leaves offline Cookie Jar failures for manual retry without changing saved consent', () => {
    const recovery = TestBed.inject(ModuleRecovery);
    view.navigator.onLine = false;
    recovery.cookiesFailed(false);
    expect(view.location.reload).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(COOKIE_RETRY_KEY)).toBeNull();
    recovery.reloadCookies(false);
    expect(sessionStorage.getItem(COOKIE_RETRY_KEY)).toBe('first-visit');
    expect(view.location.reload).toHaveBeenCalledTimes(1);
  });
  it('reopens the homepage widget once on the same route after a manual reload', () => {
    const recovery = TestBed.inject(ModuleRecovery);
    recovery.reloadHomepageFit();
    expect(view.location.reload).toHaveBeenCalledOnce();
    view.location.pathname = '/';
    expect(recovery.takeHomepageFitRetry()).toBe(false);
    view.location.pathname = '/c-r4v8';
    expect(recovery.takeHomepageFitRetry()).toBe(true);
    expect(recovery.takeHomepageFitRetry()).toBe(false);
  });

  it('shows manual recovery when storage cannot enforce a cross-reload limit', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw Error('blocked');
    });
    const recovery = TestBed.inject(ModuleRecovery);
    recovery.navigationFailed(new NavigationError(1, '/about', missing));
    recovery.greetingFailed();
    expect(view.location.assign).not.toHaveBeenCalled();
    expect(view.location.reload).not.toHaveBeenCalled();
    expect(recovery.routeFailure()).toContain('/about');
    recovery.reloadGreeting();
    expect(view.location.reload).toHaveBeenCalledTimes(1);
  });
});
