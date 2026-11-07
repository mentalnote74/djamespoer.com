// Local INTERNAL review only. Start both servers described in docs/scrum-182-review.md.
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
await mkdir('tmp/scrum-182-visual', { recursive: true });
const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
const r = {};
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1440, height: 1000 });
  await p.evaluateOnNewDocument(() => localStorage.setItem('portfolio.analytics.internal', '1'));
  let failLayer = true;
  await p.setRequestInterception(true);
  p.on('request', (req) =>
    failLayer && req.url().includes('/conservatory/') && req.url().includes('/interior-')
      ? req.abort()
      : req.continue(),
  );
  await p.goto('http://127.0.0.1:4379/', { waitUntil: 'networkidle0' });
  await p.waitForSelector('.djp-conservatory[data-layer-stage="4"]');
  r.failedLayerRecovery = true;
  failLayer = false;
  await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await p.reload({ waitUntil: 'networkidle0' });
  await p.$eval('.home-projects li[data-treatment="showroom"]', (n) =>
    n.scrollIntoView({ block: 'center' }),
  );
  await p.waitForFunction(() =>
    [...document.querySelectorAll('.home-projects img')].every(
      (n) => n.complete && n.naturalWidth > 0,
    ),
  );
  await (
    await p.$('.home-projects')
  ).screenshot({ path: 'tmp/scrum-182-visual/loaded-projects.png' });
  r.images = await p.$$eval('.home-projects img', (ns) =>
    ns.map((n) => ({ src: n.currentSrc, width: n.naturalWidth })),
  );
  await p.evaluate(() => scrollTo(0, 200));
  const before = await p.evaluate(() => scrollY);
  for (let i = 0; i < 13; i++) {
    if (await p.$('.carousel__slide:not([hidden])[data-slide-id="shady-white-van"]')) break;
    await p.$eval('button[aria-label="Next slide"]', (n) => n.click());
    await new Promise((r) => setTimeout(r, 80));
  }
  await p.waitForSelector('.carousel__slide:not([hidden]) iframe');
  let child;
  for (let i = 0; i < 100; i++) {
    child = p.frames().find((f) => f.url().includes('4382/#'));
    if (child && (await child.$('#swv-embed-stage'))) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  await new Promise((r) => setTimeout(r, 1000));
  r.homeFrame = {
    before,
    after: await p.evaluate(() => scrollY),
    child: await child.evaluate(() => ({
      top: document.querySelector('#swv-embed-stage').getBoundingClientRect().top,
      hash: location.hash,
    })),
  };
  assert.equal(r.homeFrame.before, r.homeFrame.after);
  assert(Math.abs(r.homeFrame.child.top) < 1);
  await p.goto('http://127.0.0.1:4382/__review/scroll-parent', { waitUntil: 'domcontentloaded' });
  await p.evaluate(() => {
    document.querySelector('#hold').focus({ preventScroll: true });
    scrollTo(0, 450);
    window.mount();
  });
  for (let i = 0; i < 100; i++) {
    child = p.frames().find((f) => f.url().includes('localhost:4382/#'));
    if (child && (await child.$('#swv-embed-stage'))) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  await new Promise((r) => setTimeout(r, 1000));
  await p.$eval('iframe', (n) => {
    n.width = 750;
    n.height = 250;
  });
  await new Promise((r) => setTimeout(r, 700));
  r.resized = {
    parent: await p.evaluate(() => ({ y: scrollY, focus: document.activeElement.id })),
    child: await child.evaluate(
      () => document.querySelector('#swv-embed-stage').getBoundingClientRect().top,
    ),
  };
  assert.equal(r.resized.parent.y, 450);
  assert.equal(r.resized.parent.focus, 'hold');
  assert(Math.abs(r.resized.child) < 1);
  await p.evaluate(() => scrollTo(0, 600));
  await new Promise((r) => setTimeout(r, 500));
  assert.equal(await p.evaluate(() => scrollY), 600);
  r.parentUserScroll = true;
  await writeFile('tmp/scrum-182-visual/regressions.json', JSON.stringify(r, null, 2));
  console.log(JSON.stringify(r, null, 2));
} finally {
  await b.close();
}
