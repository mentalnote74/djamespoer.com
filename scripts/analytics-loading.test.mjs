import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
const html = await readFile(new URL('../src/index.html', import.meta.url), 'utf8');
const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .map((m) => m[1])
  .find((s) => s.includes('G-WQBYGF4Z8F'));
class Element {
  constructor(href, zone = 'content', download = false) {
    Object.assign(this, { href, zone, download });
  }
  closest(selector) {
    return selector === 'a[href]' ? this : selector === this.zone ? this : null;
  }
  hasAttribute(name) {
    return name === 'download' && this.download;
  }
}
function load(url = 'https://djamespoer.com/', storage = new Map(), consent = 'granted') {
  const appended = [],
    listeners = new Map(),
    clicks = new Map();
  let idle, quiet;
  const context = {
    Date,
    matchMedia: () => ({ matches: false }),
    URL,
    URLSearchParams,
    Element,
    location: new URL(url),
    localStorage: {
      setItem: (key, value) => storage.set(key, value),
      getItem: (key) => storage.get(key),
      removeItem: (key) => storage.delete(key),
    },
    document: {
      cookie: consent ? `portfolio_analytics_consent=${consent}` : '',
      createElement: () => ({}),
      head: { append: (tag) => appended.push(tag) },
      addEventListener: (name, callback) => clicks.set(name, callback),
    },
    addEventListener: (name, callback, options) => {
      if (name === 'portfolio-ready') assert.equal(options.once, true);
      listeners.set(name, callback);
    },
    removeEventListener: (name) => listeners.delete(name),
    setTimeout: (callback, delay) => {
      assert.equal(delay, 8000);
      quiet = callback;
    },
    requestIdleCallback: (callback) => {
      idle = callback;
    },
  };
  context.window = context;
  vm.runInNewContext(script, context);
  const activate = (href, zone = 'content', download = false, extra = {}) =>
    clicks.get(extra.type ?? 'click')?.({
      type: 'click',
      button: 0,
      isTrusted: true,
      target: new Element(href, zone, download),
      ...extra,
    });
  const events = () =>
    Array.from(context.dataLayer ?? [], (args) => Array.from(args)).filter(
      (args) => args[0] === 'event',
    );
  return {
    context,
    appended,
    listeners,
    clicks,
    idle: () => idle(),
    quiet: () => quiet(),
    activate,
    events,
  };
}
test('keeps the same GA configuration and deferred rendered-readiness loading', () => {
  const f = load();
  assert.equal(f.context.dataLayer.length, 3);
  assert.equal(f.appended.length, 0);
  assert.equal(f.clicks.size, 0, 'custom events now use explicit typed Angular hooks');
  f.listeners.get('portfolio-ready')();
  f.quiet();
  assert.equal(f.appended.length, 0);
  f.idle();
  assert.equal(f.appended.length, 1);
  assert.equal(f.appended[0].src, 'https://www.googletagmanager.com/gtag/js?id=G-WQBYGF4Z8F');
});
test('only production hosts initialize analytics', () => {
  for (const host of [
    'localhost:4417',
    '127.0.0.1:4417',
    'api-test.djamespoer.com',
    'preview.workers.dev',
    'nurseericakortz.com',
  ]) {
    const f = load('https://' + host + '/');
    assert.equal(f.context.dataLayer, undefined);
    assert.equal(f.clicks.size, 0);
  }
  assert.equal(load('https://www.djamespoer.com/').context.dataLayer.length, 3);
});
test('internal marker suppresses GA before configuration and persists until explicitly cleared', () => {
  const storage = new Map();
  assert.equal(load('https://djamespoer.com/?internal=1', storage).context.dataLayer, undefined);
  assert.equal(load('https://djamespoer.com/thingamajob', storage).context.dataLayer, undefined);
  assert.equal(load('https://djamespoer.com/?internal=0', storage).context.dataLayer.length, 3);
});

test('one page-view owner and safe external campaigns, without arbitrary browser data', () => {
  const f = load(
    'https://djamespoer.com/about?utm_source=linkedin&utm_medium=social&utm_campaign=good-enough&email=hidden@example.invalid#private',
  );
  const config = Array.from(f.context.dataLayer)
    .map((a) => Array.from(a))
    .find((a) => a[0] === 'config')[2];
  assert.equal(config.send_page_view, false);
  assert.equal(config.campaign_source, 'linkedin');
  assert.equal(config.campaign_name, 'good-enough');
  assert.equal(config.page_location, undefined);
  assert.equal(Array.from(f.context.dataLayer[1])[1].page_location, 'https://djamespoer.com/');
  assert.doesNotMatch(JSON.stringify(config), /hidden|@|private|email/);
});

test('saved denial and invalid saved preferences suppress the tag and queue', () => {
  for (const consent of ['denied', 'invalid']) {
    const f = load('https://djamespoer.com/', new Map(), consent);
    assert.equal(f.context.dataLayer, undefined);
    assert.equal(f.appended.length, 0);
  }
});
test('deferred loader rechecks revocation and internal marking before inserting the tag', () => {
  for (const change of ['consent', 'internal']) {
    const store = new Map();
    const f = load('https://djamespoer.com/', store);
    f.listeners.get('portfolio-ready')();
    f.quiet();
    if (change === 'consent') f.context.document.cookie = 'portfolio_analytics_consent=denied';
    else store.set('portfolio.analytics.internal', '1');
    f.idle();
    assert.equal(f.appended.length, 0);
  }
});

test('unset preference initializes analytics without settings; denial wins across saved values', () => {
  const f = load('https://djamespoer.com/', new Map(), '');
  assert.equal(f.context.dataLayer.length, 3);
  f.listeners.get('portfolio-ready')();
  f.quiet();
  f.idle();
  assert.equal(f.appended.length, 1);
  const denied = load(
    'https://djamespoer.com/',
    new Map(),
    'granted; portfolio_analytics_consent=denied',
  );
  assert.equal(denied.context.dataLayer, undefined);
});

test('article referral codes decode before GA config and retain explicit campaign attribution', () => {
  const mappings = {
    '7k': ['linkedin', 'social', 'share_button'],
    q4: ['linkedin', 'social', 'manual_post'],
    '9v': ['twitter', 'social', 'share_button'],
    m2: ['twitter', 'social', 'manual_post'],
    '3j': ['facebook', 'social', 'share_button'],
    w8: ['facebook', 'social', 'manual_post'],
    '6p': ['bluesky', 'social', 'share_button'],
    h5: ['bluesky', 'social', 'manual_post'],
    c9: ['unknown', 'share', 'native_share'],
    n7: ['unknown', 'share', 'copy_link'],
  };
  const origin = 'https://djamespoer.com';
  const path = '/blognostisphere/flex';
  const configFor = ({ context }) => JSON.parse(JSON.stringify(context.dataLayer[2][2]));
  for (const [code, [source, medium, content]] of Object.entries(mappings)) {
    const fixture = load(origin + path + '?r=' + code + '&private=value');
    assert.deepEqual(configFor(fixture), {
      campaign_source: source,
      campaign_medium: medium,
      campaign_name: 'flex',
      campaign_content: content,
      send_page_view: false,
    });
    assert.deepEqual(
      Object.fromEntries(new URLSearchParams(fixture.context.portfolioEntryCampaignQuery)),
      {
        utm_source: source,
        utm_medium: medium,
        utm_campaign: 'flex',
        utm_content: content,
      },
    );
  }
  for (const suffix of [path + '?r=9V', path + '?r=__proto__', '/resume?r=9v']) {
    const fixture = load(origin + suffix);
    assert.deepEqual(configFor(fixture), { send_page_view: false });
    assert.equal(fixture.context.portfolioEntryCampaignQuery, undefined);
  }
  for (const suffix of [path + '?r=9v', '/resume']) {
    const fixture = load(
      origin +
        suffix +
        (suffix.includes('?') ? '&' : '?') +
        'utm_source=resume-direct&utm_medium=email&utm_campaign=job-search',
    );
    assert.deepEqual(configFor(fixture), {
      campaign_source: 'resume-direct',
      campaign_medium: 'email',
      campaign_name: 'job-search',
      send_page_view: false,
    });
    assert.equal(fixture.context.portfolioEntryCampaignQuery, undefined);
  }
  assert.equal(
    load(origin + path + '?r=9v', new Map([['portfolio.analytics.internal', '1']])).context
      .dataLayer,
    undefined,
  );
  assert.equal(load(origin + path + '?r=9v', new Map(), 'denied').context.dataLayer, undefined);
});
