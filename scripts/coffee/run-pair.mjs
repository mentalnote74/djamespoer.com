// [Larry] SCRUM-215: controlled, sequential live Lighthouse comparison. No PSI dependency.
import lighthouse from 'lighthouse';
import puppeteer from 'puppeteer-core';
import desktop from 'lighthouse/core/config/desktop-config.js';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { normalizeSiteUrl, COFFEE_CATEGORIES, coffeeTally, coffeeVerdict } from '../../src/app/features/coffee/coffee-contract.ts';

const categories = COFFEE_CATEGORIES.map(({ psi }) => psi);
const collector = (url) => /https:\/\/[^/]*(?:google-analytics\.com|analytics\.google\.com)\/(?:g\/)?collect\b/.test(url)
  || /\/cdn-cgi\/rum(?:\?|$)/.test(url);

/** All run settings shared by both sites; Lighthouse receives a separate fresh Chrome each time. */
export function comparisonConfig(strategy) {
  if (!['mobile', 'desktop'].includes(strategy)) throw Error('Choose mobile or desktop explicitly.');
  return {
    extends: 'lighthouse:default',
    settings: {
      ...(strategy === 'desktop' ? desktop.settings : {}),
      onlyCategories: categories,
      locale: 'en-US',
      throttlingMethod: 'simulate',
      disableStorageReset: false,
      output: ['json', 'html'],
    },
  };
}

export async function runPair({ visitor, james = 'https://djamespoer.com/', strategy, executablePath, output }) {
  const urls = [visitor, james].map((input) => {
    const value = normalizeSiteUrl(input);
    if (!value.ok) throw Error('Both targets must be valid public HTTP(S) URLs.');
    return value.url;
  });
  const configuration = comparisonConfig(strategy);
  const directory = resolve(output);
  await mkdir(dirname(directory), { recursive: true });
  await mkdir(directory); // Never overwrite a previous comparison's evidence.
  const receipt = {
    runner: 'direct Lighthouse; sequential fresh Chrome profiles on one host',
    startedAt: new Date().toISOString(),
    strategy,
    policy: 'INTERNAL marker seeded before scripts on both sites; collection endpoints intercepted equally; page assets and scripts remain live',
    limitation: 'INTERNAL suppresses DJP analytics startup. These are controlled INTERNAL measurements, not a claim of identical PSI/public-visitor behavior. Simulated throttling and serial execution do not eliminate external network/content variability.',
    configuration,
    runs: [],
  };
  let chromeVersion;
  for (let index = 0; index < urls.length; index++) {
    const role = index === 0 ? 'visitor' : 'james';
    const started = Date.now();
    const browser = await puppeteer.launch({ executablePath, headless: true,
      ignoreDefaultArgs: ['--enable-automation'],
      args: ['--disable-extensions', '--disable-background-networking', '--no-first-run'],
    });
    const entry = { role, url: urls[index], startedAt: new Date(started).toISOString(), collectorRequestsBlocked: 0 };
    try {
      const page = await browser.newPage();
      await page.evaluateOnNewDocument(() => {
        try { localStorage.setItem('portfolio.analytics.internal', '1'); } catch {}
      });
      await page.setRequestInterception(true);
      page.on('request', (request) => {
        if (collector(request.url())) { entry.collectorRequestsBlocked++; void request.abort('blockedbyclient'); }
        else void request.continue();
      });
      const session = await page.createCDPSession();
      const version = await session.send('Browser.getVersion');
      entry.chrome = version.product;
      entry.readyAt = new Date().toISOString();
      chromeVersion ??= entry.chrome;
      assert.equal(entry.chrome, chromeVersion, 'Chrome version changed between sites');
      await session.detach();
      console.log(JSON.stringify({ role, url: entry.url, chrome: entry.chrome, readyAt: entry.readyAt, state: 'running' }));
      const result = await lighthouse(entry.url, { logLevel: 'error' }, structuredClone(configuration), page);
      if (!result) throw Error('Lighthouse returned no result.');
      const { lhr } = result;
      // Save complete evidence even if Lighthouse reports a runtime/audit failure.
      await writeFile(resolve(directory, role + '.lhr.json'), JSON.stringify(lhr, null, 2));
      const html = Array.isArray(result.report) ? result.report[1] : result.report;
      await writeFile(resolve(directory, role + '.html'), html);
      entry.lighthouseVersion = lhr.lighthouseVersion;
      entry.actualSettings = lhr.configSettings;
      entry.environment = lhr.environment;
      entry.fetchTime = lhr.fetchTime;
      entry.finalUrl = lhr.finalDisplayedUrl;
      entry.warnings = lhr.runWarnings;
      entry.runtimeError = lhr.runtimeError;
      assert.equal(await page.evaluate(() => localStorage.getItem('portfolio.analytics.internal')), '1', 'INTERNAL marker lost');
      if (lhr.runtimeError?.code) throw Error(lhr.runtimeError.code + ': ' + lhr.runtimeError.message);
      entry.scores = {};
      for (const category of COFFEE_CATEGORIES) {
        const score = lhr.categories[category.psi]?.score;
        if (typeof score !== 'number') throw Error('Missing score: ' + category.psi);
        entry.scores[category.id] = Math.round(score * 100);
      }
      entry.metrics = Object.fromEntries(['first-contentful-paint', 'largest-contentful-paint', 'total-blocking-time', 'cumulative-layout-shift', 'speed-index']
        .map((id) => [id, lhr.audits[id]?.numericValue]));
      entry.status = 'complete';
    } catch (error) {
      entry.status = 'failed';
      entry.error = String(error);
    } finally {
      await browser.close();
    }
    entry.elapsedMs = Date.now() - started;
    receipt.runs.push(entry);
    await writeFile(resolve(directory, 'receipt.json'), JSON.stringify(receipt, null, 2));
    console.log(JSON.stringify({ role, status: entry.status, elapsedMs: entry.elapsedMs, scores: entry.scores, error: entry.error }));
  }
  const [a, b] = receipt.runs;
  receipt.sameActualSettings = JSON.stringify(a.actualSettings) === JSON.stringify(b.actualSettings);
  receipt.sameVersions = a.chrome === b.chrome && a.lighthouseVersion === b.lighthouseVersion;
  receipt.comparable = a.status === 'complete' && b.status === 'complete' && receipt.sameActualSettings && receipt.sameVersions;
  receipt.completedAt = new Date().toISOString();
  // Match the current drawer response shape; a failure stays null, never zero or historical.
  const site = (run) => run.status === 'complete' ? {
    url: run.url, host: new URL(run.url).hostname,
    mobile: null, desktop: null,
    [strategy]: { fetchedAt: run.fetchTime, reportUrl: run.role + '.html', scores: run.scores },
  } : null;
  receipt.response = { mode: 'challenge', tests: [strategy], visitor: site(a), james: site(b) };
  const tally = coffeeTally(receipt.response.visitor, receipt.response.james, [strategy]);
  receipt.verdict = receipt.comparable ? coffeeVerdict(tally) : 'no_verdict';
  receipt.tally = tally;
  await writeFile(resolve(directory, 'receipt.json'), JSON.stringify(receipt, null, 2));
  if (!receipt.comparable) throw Error('Pair incomplete or settings differ; inspect receipt. No valid verdict.');
  return receipt;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const options = Object.fromEntries(process.argv.slice(2).map((argument) => {
    const separator = argument.indexOf('=');
    if (!argument.startsWith('--') || separator < 3) throw Error('Use --name=value arguments.');
    return [argument.slice(2, separator), argument.slice(separator + 1)];
  }));
  const result = await runPair({ visitor: options.url, james: options.self, strategy: options.strategy,
    executablePath: options.chrome || process.env.CHROME_PATH,
    output: options.out || 'tmp/coffee-direct',
  });
  console.log(JSON.stringify({ comparable: result.comparable, verdict: result.verdict, output: options.out || 'tmp/coffee-direct' }));
}
