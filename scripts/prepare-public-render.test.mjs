import { test } from 'node:test';
import assert from 'node:assert/strict';
import { routePreloads } from './prepare-public-render.mjs';
import { campaignDestination, localCampaignHref } from '../src/app/content/campaign-path.ts';
test('preloads only current route static dependency graph, not other lazy/private features', () => {
  const stats = {
    outputs: {
      'route.js': {
        entryPoint: 'route.ts',
        imports: [
          { path: 'workflow.js', kind: 'import-statement' },
          { path: 'other.js', kind: 'dynamic-import' },
        ],
      },
      'workflow.js': { imports: [{ path: 'core.js', kind: 'import-statement' }] },
      'core.js': { imports: [] },
      'other.js': { imports: [] },
    },
  };
  assert.deepEqual(routePreloads(stats, 'route.ts'), ['route.js', 'workflow.js', 'core.js']);
  assert.throws(() => routePreloads(stats, 'missing.ts'));
  stats.outputs['workflow.js'].imports.push({ path: '../private.js', kind: 'import-statement' });
  assert.throws(() => routePreloads(stats, 'route.ts'));
});
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { preparePublicRender, releaseFullStylesheet, startHome } from './prepare-public-render.mjs';
test('built hints and inline CSS are idempotent and preload only the requested public route', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'public-render-'));
  try {
    await mkdir(join(dir, 'browser'));
    await writeFile(join(dir, 'browser', 'styles-abc.css'), 'body{color:#17212b}');
    await writeFile(
      join(dir, 'browser', 'index.html'),
      '<html><head><base href="/"><link rel="stylesheet" href="styles-abc.css" media="print"><noscript><link rel="stylesheet" href="styles-abc.css"></noscript><link rel="modulepreload" href="core-abc.js"></head><body><script src="main-abc.js" type="module"></script></body></html>',
    );
    await writeFile(
      join(dir, 'browser-stats.json'),
      JSON.stringify({
        outputs: {
          'main-abc.js': {
            entryPoint: 'src/main.ts',
            imports: [{ path: 'core-abc.js', kind: 'import-statement' }],
          },
          'route-abc.js': {
            entryPoint: 'src/app/components/thingamajob-product/thingamajob-product.ts',
            imports: [{ path: 'core-abc.js', kind: 'import-statement' }],
          },
          'core-abc.js': { imports: [] },
        },
      }),
    );
    await writeFile(
      join(dir, 'browser', 'index.csr.html'),
      '<html><head><title>Home</title><meta name="robots" content="index, follow"><link rel="canonical" href="https://djamespoer.com/"><script id="portfolio-structured-data" type="application/ld+json">{}</script><link rel="stylesheet" href="styles-abc.css"></head><body><app-root></app-root></body></html>',
    );
    const townDocument = '<html><body>Standalone saved Town scene<script src="scene.js"></script></body></html>';
    await mkdir(join(dir, 'browser', 'creative-town-hero'));
    await writeFile(join(dir, 'browser', 'creative-town-hero', 'index.html'), townDocument);
    await preparePublicRender(dir);
    assert.equal(await readFile(join(dir, 'browser', 'creative-town-hero', 'index.html'), 'utf8'), townDocument);
    const csr = await readFile(join(dir, 'browser', 'index.csr.html'), 'utf8');
    assert.equal(csr.includes('data-public-styles'), true);
    assert.match(csr, /name="robots" content="noindex, nofollow"/);
    assert.equal(csr.includes('data-home-artwork-preload'), false);
    assert.equal(csr.includes('<app-root></app-root>'), true);
    const first = await readFile(join(dir, 'browser', 'index.html'), 'utf8');
    const fallback = await readFile(join(dir, 'browser', '404.html'), 'utf8');
    assert.match(fallback, /<title>Page not found \| D\. James Poer<\/title>/);
    assert.match(fallback, /name="robots" content="noindex, nofollow"/);
    assert.match(fallback, /<app-root><\/app-root><noscript><div role="main">/);
    assert.match(fallback, /<a href="\/">Return to Home<\/a>/);
    assert.doesNotMatch(fallback, /rel="canonical"|portfolio-structured-data/);
    await preparePublicRender(dir);
    assert.equal(await readFile(join(dir, 'browser', '404.html'), 'utf8'), fallback);
    assert.equal(await readFile(join(dir, 'browser', 'index.html'), 'utf8'), first);
    assert.equal((first.match(/data-public-styles/g) || []).length, 1);
    assert.equal(first.includes('rel="stylesheet"'), false);
    // The app bundle and its preloads never compete with the hero image.
    assert.match(first, /<script src="main-abc\.js" type="module" fetchpriority="low">/);
    assert.match(first, /<link rel="modulepreload" href="core-abc\.js" fetchpriority="low">/);
    assert.ok(first.indexOf('<base href="/">') < first.indexOf('<script data-route-preloads>'));
    const script = first.match(/<script data-route-preloads>([\s\S]*?)<\/script>/)[1];
    for (const pathname of ['/thingamajob', '/thingamajob/', '/about']) {
      const links = [];
      vm.runInNewContext(script, {
        location: { pathname },
        document: { createElement: () => ({}), head: { append: (link) => links.push(link) } },
      });
      assert.equal(links.length, pathname.startsWith('/thingamajob') ? 3 : 0);
      assert.equal(links.every((link) => link.fetchPriority === 'low'), true);
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

// SCRUM-284: the LCP poster preload moves up beside the viewport, once, on every run.
test('moves the Thingamajob poster preloads to the top of <head>', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'public-render-'));
  try {
    await mkdir(join(dir, 'browser', 'thingamajob'), { recursive: true });
    await writeFile(join(dir, 'browser', 'styles-abc.css'), 'body{color:#17212b}');
    const styles = '<link rel="stylesheet" href="styles-abc.css">';
    await writeFile(
      join(dir, 'browser-stats.json'),
      JSON.stringify({
        outputs: {
          'main-abc.js': { entryPoint: 'src/main.ts', imports: [] },
          'route-abc.js': {
            entryPoint: 'src/app/components/thingamajob-product/thingamajob-product.ts',
            imports: [],
          },
        },
      }),
    );
    await writeFile(
      join(dir, 'browser', 'index.csr.html'),
      `<html><head>${styles}</head><body><app-root></app-root></body></html>`,
    );
    await writeFile(
      join(dir, 'browser', 'index.html'),
      `<html><head>${styles}</head><body></body></html>`,
    );
    const poster = (family) =>
      `<link rel="preload" as="image" data-thingamajob-poster="${family}">`;
    const page = join(dir, 'browser', 'thingamajob', 'index.html');
    await writeFile(
      page,
      `<html><head><meta name="viewport" content="width=device-width"><style>${'x'.repeat(
        1000,
      )}</style>${styles}${poster('desktop')}${poster('mobile')}</head><body><script src="main-abc.js" type="module"></script></body></html>`,
    );
    for (let run = 0; run < 2; run++) {
      await preparePublicRender(dir);
      const html = await readFile(page, 'utf8');
      assert.match(
        html,
        /<meta name="viewport"[^>]*><link[^>]*"desktop"><link[^>]*"mobile"><style>/,
      );
      assert.equal(html.match(/data-thingamajob-poster/g).length, 2);
      const startup = html.match(/<script data-thingamajob-hydration>([\s\S]*?)<\/script>/);
      assert.ok(startup);
      assert.match(startup[1], /first-contentful-paint/);
      assert.doesNotMatch(startup[1], /\r/);
      assert.equal(html.match(/data-thingamajob-desktop-hints/g).length, 1);
      assert.doesNotMatch(html, /<script src="main-abc\.js"/);
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('keeps critical CSS and does not inline the rest of the sheet', () => {
  const css = 'body{color:#17212b}';
  const page = `<head><style>${css}</style><link rel="stylesheet" href="styles-abc.css" media="print" onload="this.media='all'"><noscript><link rel="stylesheet" href="styles-abc.css"></noscript></head>`;
  const released = releaseFullStylesheet(page);
  assert.ok(released);
  assert.match(released, /<style>body\{color:#17212b\}<\/style>/);
  assert.match(
    released,
    /<link rel="stylesheet" href="styles-abc\.css" media="print" data-public-styles><script src="\/js\/public-styles\.js" defer><\/script>/,
  );
  assert.doesNotMatch(released, /onload=/);
  assert.equal((released.match(/data-public-styles/g) || []).length, 1);
  assert.match(released, /<noscript><link rel="stylesheet" href="styles-abc\.css"><\/noscript>/);
  assert.equal(releaseFullStylesheet(released), released);
  assert.equal(releaseFullStylesheet('<link rel="stylesheet" href="styles-abc.css">'), null);
});

function bootHome({ matches, complete, hero = true, desktopGate = false, fitRetry = false } = {}) {
  const links = [];
  const scripts = [];
  const listeners = {};
  const heroEl = hero
    ? {
        complete: !!complete,
        listeners: {},
        addEventListener(type, callback) {
          this.listeners[type] = callback;
        },
        removeEventListener(type) {
          delete this.listeners[type];
        },
      }
    : null;
  const document = {
    documentElement: { dataset: {} },
    addEventListener() {},
    head: {
      append(node) {
        (node.rel ? links : scripts).push(node);
      },
    },
    createElement() {
      return {};
    },
    querySelector(selector) {
      if (selector === 'img[fetchpriority="high"]') return heroEl;
      return null;
    },
  };
  let timeout;
  let reportPaint;
  let observedPaint;
  class PerformanceObserver {
    static supportedEntryTypes = ['largest-contentful-paint'];
    constructor(callback) {
      reportPaint = (element) => callback({ getEntries: () => [{ element }] });
    }
    observe(options) {
      observedPaint = options;
    }
    disconnect() {
      reportPaint = undefined;
    }
  }
  const sandbox = {
    document,
    PerformanceObserver,
    window: {
      PerformanceObserver,
      addEventListener(type, callback) {
        listeners[type] = callback;
      },
      removeEventListener(type) {
        delete listeners[type];
      },
    },
    matchMedia() {
      return { matches };
    },
    location: { pathname: '/c-r4v8' },
    sessionStorage: { getItem: () => fitRetry ? '/c-r4v8' : null },
    setTimeout(callback) {
      timeout = callback;
      return 1;
    },
    clearTimeout() {
      timeout = undefined;
    },
  };
  sandbox.window.window = sandbox.window;
  vm.runInNewContext(
    `(${startHome.toString()})('main-abc.js',['core-abc.js'],${desktopGate},'portfolio.home-fit-retry.v1')`,
    sandbox,
  );
  return { links, scripts, listeners, heroEl, timeout, document, reportPaint, observedPaint };
}

test('mobile home does not fetch the app in the parse turn when the hero already loaded', () => {
  const idle = bootHome({ matches: true, complete: true });
  assert.deepEqual(idle.scripts, []);
  assert.deepEqual(idle.links, []);
  assert.equal(typeof idle.listeners.pointerdown, 'function');
  assert.equal(typeof idle.listeners.keydown, 'function');
  assert.equal(typeof idle.timeout, 'function');
  idle.timeout();
  assert.equal(idle.scripts.length, 1);
  assert.equal(idle.scripts[0].src, '/main-abc.js');
  assert.equal(idle.scripts[0].fetchPriority, 'low');
  assert.equal(idle.links[0].href, '/core-abc.js');
  assert.equal(idle.links[0].fetchPriority, 'low');
});

test('an uncached mobile hero follows the same interaction-first path', () => {
  const pending = bootHome({ matches: true, complete: false });
  assert.deepEqual(pending.scripts, []);
  assert.equal(pending.heroEl.listeners.load, undefined);
  assert.equal(typeof pending.heroEl.listeners.error, 'function');
  pending.listeners.click({ target: {} });
  assert.equal(pending.scripts.length, 1);
});

test('starts immediately when the visitor retries the inline homepage widget', () => {
  const page = bootHome({ matches: true, complete: true, fitRetry: true });
  assert.equal(page.scripts[0].src, '/main-abc.js');
  assert.equal(page.timeout, undefined);
});

test('a carousel control used before hydration keeps autoplay paused', () => {
  const page = bootHome({ matches: true, complete: true });
  const control = { closest: (selector) => (selector === '.carousel__controls' ? {} : null) };
  page.listeners.pointerdown({ target: control });
  assert.equal(page.document.documentElement.dataset.carouselPaused, 'true');
  assert.equal(page.scripts.length, 1);
});

test('desktop articles and pages with no hero still start immediately', () => {
  assert.equal(bootHome({ matches: false, complete: false }).scripts.length, 1);
  assert.equal(bootHome({ matches: true, hero: false }).scripts.length, 1);
});

test('desktop home fetches Angular after the hero paints', () => {
  const page = bootHome({ matches: false, complete: true, desktopGate: true });
  assert.deepEqual({ ...page.observedPaint }, { type: 'largest-contentful-paint', buffered: true });
  page.reportPaint({});
  assert.equal(page.scripts.length, 0);
  assert.equal(page.links.length, 0);
  page.reportPaint(page.heroEl);
  assert.equal(page.scripts[0].src, '/main-abc.js');
  assert.equal(page.listeners.keydown, undefined);
});

test('desktop home can start on keyboard input before the hero paints', () => {
  const page = bootHome({ matches: false, complete: false, desktopGate: true });
  const control = { closest: (selector) => (selector === '.carousel__controls' ? {} : null) };
  page.listeners.keydown({ target: control });
  page.reportPaint(page.heroEl);
  assert.equal(page.document.documentElement.dataset.carouselPaused, 'true');
  assert.equal(page.scripts.length, 1);
});

test('the homepage build replaces main.js with the hero gate', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'public-render-home-'));
  try {
    await mkdir(join(dir, 'browser'));
    await writeFile(join(dir, 'browser', 'styles-abc.css'), 'body{color:#17212b}');
    await writeFile(
      join(dir, 'browser-stats.json'),
      JSON.stringify({
        outputs: {
          'main-abc.js': { entryPoint: 'src/main.ts', imports: [{ path: 'core-abc.js', kind: 'import-statement' }] },
          'route-abc.js': {
            entryPoint: 'src/app/components/thingamajob-product/thingamajob-product.ts',
            imports: [],
          },
          'core-abc.js': { imports: [] },
        },
      }),
    );
    await writeFile(
      join(dir, 'browser', 'index.csr.html'),
      '<html><head><title>Home</title><link rel="stylesheet" href="styles-abc.css"></head><body><app-root></app-root></body></html>',
    );
    await writeFile(
      join(dir, 'browser', 'index.html'),
      `<html><head><meta name="viewport" content="width=device-width"><style>body{}</style><link rel="stylesheet" href="styles-abc.css"></head><body>
        <section data-slide-id="djp-conservatory"><app-slide-image class="background"><picture>
          <source media="(max-width: 600px)" type="image/avif" srcset="/m.avif 384w" sizes="100vw">
          <source type="image/avif" srcset="/d.avif 768w" sizes="100vw">
          <img fetchpriority="high" src="/d.webp">
        </picture></app-slide-image></section>
        <link rel="modulepreload" href="core-abc.js">
        <script src="main-abc.js" type="module"></script>
      </body></html>`,
    );
    await preparePublicRender(dir);
    const html = await readFile(join(dir, 'browser', 'index.html'), 'utf8');
    assert.match(html, /<script data-home-hydration\b/);
    assert.doesNotMatch(html, /<script src="main-abc\.js"/);
    assert.doesNotMatch(html, /<link rel="modulepreload"/);
    assert.match(html, /data-home-lcp/);
    assert.match(html, /fetchpriority="high"/);
    const startup = html.match(/<script data-home-hydration\b[^>]*>([\s\S]*?)<\/script>/)[1];
    assert.match(startup, /8000/);
    assert.match(html, /data-entry="main-abc\.js" data-preloads="core-abc\.js" data-desktop-hero="true"/);
    assert.match(startup, /"portfolio\.home-fit-retry\.v1"\);$/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('an article with a hero image gets the same mobile hero gate', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'public-render-article-'));
  try {
    await mkdir(join(dir, 'browser', 'blognostisphere', 'post'), { recursive: true });
    await writeFile(join(dir, 'browser', 'styles-abc.css'), 'body{color:#17212b}');
    await writeFile(
      join(dir, 'browser-stats.json'),
      JSON.stringify({ outputs: {
        'main-abc.js': { entryPoint: 'src/main.ts', imports: [] },
        'route-abc.js': { entryPoint: 'src/app/components/thingamajob-product/thingamajob-product.ts', imports: [] },
      } }),
    );
    await writeFile(
      join(dir, 'browser', 'index.csr.html'),
      '<html><head><title>Home</title><link rel="stylesheet" href="styles-abc.css"></head><body><app-root></app-root></body></html>',
    );
    const page = (hero) => `<html><head><meta name="viewport" content="width=device-width"><style>body{}</style><link rel="stylesheet" href="styles-abc.css"></head><body>
        ${hero}<link rel="modulepreload" href="core-abc.js"><script src="main-abc.js" type="module"></script>
      </body></html>`;
    await writeFile(join(dir, 'browser', 'index.html'), page(''));
    await writeFile(
      join(dir, 'browser', 'blognostisphere', 'post', 'index.html'),
      page('<img fetchpriority="high" src="/hero.avif">'),
    );
    await preparePublicRender(dir);
    const article = await readFile(join(dir, 'browser', 'blognostisphere', 'post', 'index.html'), 'utf8');
    assert.match(article, /<script data-home-hydration\b/);
    assert.doesNotMatch(article, /<script src="main-abc\.js"/);
    const plain = await readFile(join(dir, 'browser', 'index.html'), 'utf8');
    assert.match(plain, /<script src="main-abc\.js" type="module" fetchpriority="low">/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test('tagged navigation carries public attribution to interior pages and back home', () => {
  const homepage = new URL('https://djamespoer.com/c-r4v8?utm_source=dottie&token=private');
  const interior = campaignDestination(homepage, new URL('/engineering#proof', homepage));
  assert.equal(localCampaignHref(interior), '/engineering?campaign=c-r4v8&utm_source=dottie#proof');
  assert.equal(localCampaignHref(campaignDestination(interior, new URL('/', homepage))),
    '/c-r4v8?utm_source=dottie');
  assert.equal(localCampaignHref(campaignDestination(homepage, new URL('/account', homepage))), '/account');
  assert.equal(localCampaignHref(campaignDestination(homepage, new URL('/c-k7m2', homepage))), '/c-k7m2');
  const legacy = new URL('https://djamespoer.com/?utm_source=dottie');
  assert.equal(localCampaignHref(campaignDestination(legacy, new URL('/resume', legacy))),
    '/resume?utm_source=dottie');
});
