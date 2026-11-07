// Local INTERNAL review only. Start both servers described in docs/scrum-182-review.md.
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
await mkdir('tmp/scrum-182-visual', { recursive: true });
const origin = 'http://127.0.0.1:4379',
  out = 'tmp/scrum-182-visual';
const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
const receipt = { views: [], loading: [], errors: [], google: 0 };
try {
  for (const width of [1440, 390]) {
    const p = await browser.newPage();
    await p.setViewport({ width, height: 1000 });
    await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await p.evaluateOnNewDocument(() => {
      localStorage.setItem('portfolio.analytics.internal', '1');
      localStorage.setItem('rigby.greeting.seen.v1', '1');
    });
    p.on('pageerror', (e) => receipt.errors.push(e.message));
    const requests = [];
    p.on('request', (r) => {
      if (/google-analytics|googletagmanager/.test(r.url())) receipt.google++;
      if (r.url().includes('/conservatory/')) requests.push({ url: r.url(), at: Date.now() });
    });
    await p.goto(origin, { waitUntil: 'networkidle0' });
    await p.waitForSelector('.djp-conservatory[data-layer-stage="4"]');
    const shape = await p.evaluate(() => ({
      slides: [...document.querySelectorAll('.carousel__slide')].map((n) => n.dataset.slideId),
      cards: document.querySelectorAll('app-discovery-card').length,
      paths: [...document.querySelectorAll('.home-projects a')].map((n) => n.getAttribute('href')),
      overflow: document.documentElement.scrollWidth > innerWidth,
      thing: !!document.querySelector('app-home a[href="/thingamajob"],app-home app-thingamajob'),
      internal: localStorage.getItem('portfolio.analytics.internal'),
      h1: document.querySelectorAll('main h1').length,
    }));
    assert.equal(shape.slides.length, 13);
    for (const id of ['buildometer', 'thingamajob', 'ips', 'exl'])
      assert(!shape.slides.includes(id));
    assert.equal(shape.cards, 7);
    assert(!shape.thing && !shape.overflow);
    assert.equal(shape.h1, 1);
    assert.equal(shape.internal, '1');
    assert.deepEqual(shape.paths, [
      '/case-studies/exl',
      '/ux-product',
      '/case-studies/shady-white-van',
      '/case-studies/creative-town',
    ]);
    receipt.loading.push({ width, requests });
    await p.reload({ waitUntil: 'networkidle0' });
    await p.waitForSelector('.djp-conservatory[data-layer-stage="4"]');
    await p.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' });
    for (let i = 0; i < 8; i++) {
      await p.evaluate(
        (i) => document.querySelectorAll('.site-footer__theme-option')[i].click(),
        i,
      );
      const violations = await p.evaluate(async () =>
        (
          await axe.run({
            include: [
              ['.home-signature'],
              ['.home-projects'],
              ['.home-ai-bridge'],
              ['.home-writing'],
              ['.home-quiet-tools'],
              ['.home-closing'],
            ],
          })
        ).violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
      );
      receipt.views.push({ width, theme: i, violations, shape });
      await writeFile(`${out}/partial.json`, JSON.stringify(receipt, null, 2));
      assert.deepEqual(violations, []);
      if (i === 3) {
        await (await p.$('app-home')).screenshot({ path: `${out}/home-${width}.png` });
      }
    }
    const first = await p.$('.home-projects a');
    await first.focus();
    await p.keyboard.press('Tab');
    assert.equal(
      await p.evaluate(() =>
        document.activeElement
          .closest('app-discovery-card')
          ?.querySelector('a')
          ?.getAttribute('href'),
      ),
      '/ux-product',
    );
    await p.keyboard.press('Enter');
    await p.waitForFunction(() => location.pathname === '/ux-product');
    await p.goto(origin, { waitUntil: 'networkidle0' });
    await p.$eval('.home-projects article', (n) => n.scrollIntoView({ block: 'center' }));
    const pos = await p.$eval('.home-projects article', (n) => {
      let r = n.getBoundingClientRect();
      return { x: r.right - 15, y: r.bottom - 15 };
    });
    await p.mouse.click(pos.x, pos.y);
    await p.waitForFunction(() => location.pathname === '/case-studies/exl');
    await p.close();
  }
  assert.equal(receipt.google, 0);
  assert.deepEqual(receipt.errors, []);
  await writeFile(`${out}/browser-receipt.json`, JSON.stringify(receipt, null, 2));
  console.log(
    JSON.stringify(
      {
        views: receipt.views.length,
        google: receipt.google,
        errors: receipt.errors,
        loading: receipt.loading,
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
}
