import { TestBed } from '@angular/core/testing';
import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { PublicAnalytics } from '../../services/public-analytics';
import { CoffeeDrawerService } from './coffee-drawer.service';

describe('CoffeeDrawerService checkout return (SCRUM-259)', () => {
  let replace: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideLocationMocks(), { provide: PublicAnalytics, useValue: { track: vi.fn() } }],
    });
    replace = vi.spyOn(TestBed.inject(Location), 'replaceState');
  });
  afterEach(() => history.replaceState(null, '', '/'));

  it('opens on the outcome and drops the session ID from the address bar', () => {
    history.replaceState(null, '', '/?coffee=thanks&session_id=cs_test_abc&utm_source=x');
    const drawer = TestBed.inject(CoffeeDrawerService);
    drawer.resumeCheckout();
    expect(drawer.opened()).toBe(true);
    expect(drawer.checkout()).toEqual({ kind: 'thanks', sessionId: 'cs_test_abc' });
    expect(replace).toHaveBeenCalledWith('/', 'utm_source=x');
  });

  it('ignores ordinary visits and unknown values', () => {
    for (const search of ['', '?coffee=other']) {
      history.replaceState(null, '', '/' + search);
      const drawer = TestBed.inject(CoffeeDrawerService);
      drawer.resumeCheckout();
      expect(drawer.opened()).toBe(false);
    }
    expect(replace).not.toHaveBeenCalled();
  });

  it('opening the drawer normally leaves any outcome behind', () => {
    history.replaceState(null, '', '/?coffee=cancelled');
    const drawer = TestBed.inject(CoffeeDrawerService);
    drawer.resumeCheckout();
    expect(drawer.checkout()).toEqual({ kind: 'cancelled', sessionId: undefined });
    drawer.open();
    expect(drawer.checkout()).toBeNull();
  });
});
