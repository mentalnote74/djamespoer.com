import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { RigbyPreferences } from '../cookie-preferences/rigby-preferences';
import { CookieHuntService } from './cookie-hunt.service';
import { RigbyGuide } from './rigby-guide';
function stubMotion(): void {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
}
describe('Rigby cookie blues guide', () => {
  const hidden = Object.getOwnPropertyDescriptor(document, 'hidden');
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    localStorage.clear();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    if (hidden) Object.defineProperty(document, 'hidden', hidden);
    else Reflect.deleteProperty(document, 'hidden');
    localStorage.clear();
  });
  it('plays one reward and ignores a stale ending', () => {
    const fixture = TestBed.createComponent(RigbyGuide);
    const guide = fixture.componentInstance;
    const rigby = TestBed.inject(RigbyPreferences);
    rigby.setEnabled(true, false);
    guide.visible.set(true);
    guide.playDance({ id: 'home', flavor: 0, token: 1 });
    expect(guide.dance()).toMatchObject({ flavor: 0, id: 'home' });
    const token = guide.dance()!.token;
    guide.danceFinished(token);
    expect(guide.dance()).toBeNull();
    guide.danceFinished(token);
    expect(guide.dance()).toBeNull();
  });
  it('claims a collection that happened before the guide was listening', () => {
    stubMotion();
    const hunt = TestBed.inject(CookieHuntService);
    hunt.collect('home');
    expect(hunt.pendingDance()?.id).toBe('home');
    const fixture = TestBed.createComponent(RigbyGuide);
    const guide = fixture.componentInstance;
    const rigby = TestBed.inject(RigbyPreferences);
    rigby.setEnabled(true, false);
    guide.visible.set(true);
    fixture.detectChanges();
    TestBed.flushEffects();
    expect(guide.dance()?.id).toBe('home');
    expect(hunt.pendingDance()).toBeNull();
    fixture.destroy();
  });
  it('dances over content when the page has no clear spot, and keeps the announcement', () => {
    const hunt = TestBed.inject(CookieHuntService);
    hunt.collect('home');
    const blocker = document.createElement('button');
    blocker.checkVisibility = () => true;
    document.body.append(blocker);
    vi.spyOn(blocker, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, window.innerWidth, window.innerHeight),
    );
    stubMotion();
    const fixture = TestBed.createComponent(RigbyGuide);
    const guide = fixture.componentInstance;
    const rigby = TestBed.inject(RigbyPreferences);
    rigby.setEnabled(true, false);
    guide.visible.set(true);
    fixture.detectChanges();
    TestBed.flushEffects();
    expect(guide.dance()?.id).toBe('home');
    expect(guide.placement()).not.toBeNull();
    expect(hunt.announcement()).toContain('collected');
    expect(hunt.pendingDance()).toBeNull();
    blocker.remove();
  });
  it('ends the dance on Escape outside a text field', () => {
    stubMotion();
    const fixture = TestBed.createComponent(RigbyGuide);
    fixture.detectChanges();
    const guide = fixture.componentInstance;
    const rigby = TestBed.inject(RigbyPreferences);
    rigby.setEnabled(true, false);
    guide.visible.set(true);
    guide.playDance({ id: 'home', flavor: 3, token: 4 });
    expect(guide.dance()).not.toBeNull();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(guide.dance()).toBeNull();
    fixture.destroy();
  });
  it('keeps dancing until a scroll, then deflates before ending', () => {
    stubMotion();
    const fixture = TestBed.createComponent(RigbyGuide);
    fixture.detectChanges();
    const guide = fixture.componentInstance;
    const rigby = TestBed.inject(RigbyPreferences);
    rigby.setEnabled(true, false);
    guide.visible.set(true);
    guide.playDance({ id: 'home', flavor: 2, token: 5 });
    const token = guide.dance()!.token;
    expect(guide.danceEnding()).toBe(false);
    window.dispatchEvent(new Event('scroll'));
    expect(guide.danceEnding()).toBe(true);
    expect(guide.dance()).not.toBeNull();
    guide.danceFinished(token);
    expect(guide.dance()).toBeNull();
    expect(guide.danceEnding()).toBe(false);
    fixture.destroy();
  });
  it('takes an unhurried stand, sit, three-circle, rest sequence and restarts on activity', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }));
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
    const fixture = TestBed.createComponent(RigbyGuide);
    const guide = fixture.componentInstance;
    const rigby = TestBed.inject(RigbyPreferences);
    localStorage.setItem('rigby.greeting.seen.v1', '1');
    rigby.setEnabled(true, false);
    guide.visible.set(true);
    fixture.detectChanges();
    expect(guide.settling()).toBe('standing');
    vi.advanceTimersByTime(4999);
    expect(guide.settling()).toBe('standing');
    vi.advanceTimersByTime(1);
    expect(guide.settling()).toBe('sitting');
    vi.advanceTimersByTime(5000);
    expect(guide.settling()).toBe('circling');
    vi.advanceTimersByTime(2700);
    expect(guide.settling()).toBe('resting');
    guide.scrolling.set(true);
    fixture.detectChanges();
    expect(guide.settling()).toBe('standing');
    vi.advanceTimersByTime(20000);
    expect(guide.settling()).toBe('standing');
    fixture.destroy();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
});
