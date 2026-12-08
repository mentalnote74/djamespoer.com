import { TestBed } from '@angular/core/testing';
import { CookieHuntService, decodeJar } from './cookie-hunt.service';
import { PORTFOLIO_SLIDES } from '../../content/portfolio-slides';
import { COOKIE_TRAIL, cookiePlacement } from './cookie-trail';
import { ARTICLES } from '../../content/public-pages';

import { publicPath } from '../../services/public-analytics';
import { publicEventParameters } from '../../services/public-event-parameters';

describe('Flex article integration', () => {
  it('encodes the Flex route and Rigby cookie for GA', () => {
    const path = '/blognostisphere/flex';
    const stop = COOKIE_TRAIL.find((item) => item.path === path);
    expect(ARTICLES.some(({ slug }) => slug === 'flex')).toBe(true);
    expect(publicPath(path)).toBe(path);
    expect(stop?.id).toBe('article-flex');
    const event = {
      action: 'collected',
      location: 'rigby',
      cookie_id: 'article-flex',
      cookie_flavor: stop?.flavor,
    };
    expect(publicEventParameters('rigby_cookie', event, publicPath)).toEqual(event);
  });
});

describe('Rigby cookie hunt', () => {
  it('hides one cookie inside every Blognostisphere article', () => {
    for (const article of ARTICLES) {
      const path = '/blognostisphere/' + article.slug;
      expect(COOKIE_TRAIL.filter((stop) => stop.path === path)).toHaveLength(1);
      expect(cookiePlacement(path)).toBe(
        article.slug === 'the-tyranny-of-good-enough' ? 'early' : 'inline',
      );
      if (article.slug === 'the-tyranny-of-good-enough') {
        expect(COOKIE_TRAIL.find((stop) => stop.path === path)?.id).toBe(
          'article-the-tyranny-of-good-enough',
        );
      }
    }
  });
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });
  it('covers every distinct slide destination without duplicating variant slides or losing old IDs', () => {
    const paths = COOKIE_TRAIL.map((stop) => stop.path);
    expect(new Set(paths).size).toBe(paths.length);
    for (const slide of PORTFOLIO_SLIDES) expect(paths).toContain(slide.destination);
    expect(COOKIE_TRAIL.find((stop) => stop.id === 'portfolio')?.path).toBe('/work/djamespoer');
    expect(COOKIE_TRAIL.length).toBeGreaterThan(10);
  });
  it('uses the placement list for its total and advances clues only after collecting', () => {
    const hunt = TestBed.inject(CookieHuntService);
    expect(hunt.total).toBe(COOKIE_TRAIL.length);
    expect(hunt.count()).toBe(0);
    expect(hunt.next()?.id).toBe(COOKIE_TRAIL[0].id);
    expect(hunt.collect('not-a-cookie')).toBe(false);
    for (const stop of COOKIE_TRAIL) {
      expect(hunt.collect(stop.id)).toBe(true);
      expect(hunt.collect(stop.id)).toBe(false);
    }
    expect(hunt.count()).toBe(hunt.total);
    expect(hunt.next()).toBeUndefined();
    expect(hunt.announcement()).toContain('found them all');
  });
  it('stores durable progress and resets only the game jar', () => {
    const hunt = TestBed.inject(CookieHuntService);
    localStorage.setItem('rigby.enabled.v1', 'off');
    document.cookie = 'portfolio_cookie_preferences=1.3; Path=/';
    hunt.collect(COOKIE_TRAIL[0].id);
    expect(decodeJar(localStorage.getItem('rigby.cookie-jar.v1'))).toEqual([COOKIE_TRAIL[0].id]);
    hunt.restart();
    expect(decodeJar(localStorage.getItem('rigby.cookie-jar.v1'))).toEqual([]);
    expect(hunt.next()?.id).toBe(COOKIE_TRAIL[0].id);
    expect(localStorage.getItem('rigby.enabled.v1')).toBe('off');
    expect(document.cookie).toContain('portfolio_cookie_preferences=1.3');
  });
  it('rejects corrupt versions, ignores unknown ids and deduplicates restored cookies', () => {
    for (const value of [null, '<script>', '{}', '{"version":2,"collected":["home"]}'])
      expect(decodeJar(value)).toEqual([]);
    expect(decodeJar('{"version":1,"collected":["home","home","unknown",null]}')).toEqual(['home']);
  });
  it('keeps collecting in memory and reports blocked storage honestly', () => {
    const hunt = TestBed.inject(CookieHuntService);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(hunt.collect('home')).toBe(true);
    expect(hunt.count()).toBe(1);
    expect(hunt.saved()).toBe(false);
  });
  it('keeps the latest unclaimed dance and clears it on restart', () => {
    const hunt = TestBed.inject(CookieHuntService);
    expect(hunt.pendingDance()).toBeNull();
    expect(hunt.collect('home')).toBe(true);
    const first = hunt.pendingDance();
    expect(first).toMatchObject({ id: 'home', flavor: 0 });
    expect(hunt.collect('home')).toBe(false);
    expect(hunt.pendingDance()?.token).toBe(first?.token);
    expect(hunt.collect('about')).toBe(true);
    expect(hunt.pendingDance()?.id).toBe('about');
    hunt.dismissDance(hunt.pendingDance()?.token ?? 0);
    expect(hunt.pendingDance()).toBeNull();
    hunt.collect('engineering');
    hunt.restart();
    expect(hunt.pendingDance()).toBeNull();
    expect(hunt.announcement()).toContain('restarted');
  });
  it('emits only successful collection IDs and flavors, never duplicates, restart or restoration', () => {
    const hunt = TestBed.inject(CookieHuntService);
    const events: { id: string; flavor: number }[] = [];
    const subscription = hunt.collections.subscribe((stop) => events.push(stop));
    hunt.collected.set(decodeJar('{"version":1,"collected":["home"]}'));
    expect(events).toHaveLength(0);
    expect(hunt.collect('home')).toBe(false);
    expect(hunt.collect('unknown')).toBe(false);
    hunt.restart();
    expect(events).toHaveLength(0);
    for (const stop of COOKIE_TRAIL.slice(0, 3)) {
      expect(hunt.collect(stop.id)).toBe(true);
      expect(hunt.collect(stop.id)).toBe(false);
    }
    expect(events.map(({ id, flavor }) => ({ id, flavor }))).toEqual(
      COOKIE_TRAIL.slice(0, 3).map(({ id, flavor }) => ({ id, flavor })),
    );
    subscription.unsubscribe();
  });
});
