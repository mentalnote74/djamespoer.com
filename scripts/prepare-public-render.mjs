import { readFile, writeFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { NOT_FOUND } from '../src/app/content/not-found.ts';
import {
  campaignCode,
  campaignDestination,
  campaignIdPattern,
  campaignParameter,
  articleCode, articleIds, shareChannels,
  homepageCampaignId,
  homepageFitRetryKey,
  isCampaignId,
  localCampaignHref,
  routedHomepageCampaigns,
} from '../src/app/content/campaign-path.ts';

function bindCampaignLinks() {
  const carryCampaign = (event) => {
    const anchor = event.target.closest?.('a[href]');
    const href = anchor?.getAttribute('href');
    if (!href || href.startsWith('#') || anchor.hasAttribute('download')) return;
    const current = new URL(location.href);

    const destination = new URL(href, document.baseURI);
    if (destination.origin !== current.origin) return;
    const before = localCampaignHref(destination);
    const after = localCampaignHref(campaignDestination(current, destination));
    if (after !== before) anchor.setAttribute('href', after);
  };
  for (const type of ['click', 'auxclick', 'contextmenu']) {
    document.addEventListener(type, carryCampaign, true);
  }
}

const campaignLinkScript = '<script data-campaign-links>(() => {\n' +
  'const campaignIdPattern = ' + campaignIdPattern + ';\n' +
  'const campaignParameter = ' + JSON.stringify(campaignParameter) + ';\n' +
  'const articleIds = ' + JSON.stringify(articleIds) + ', shareChannels = ' + JSON.stringify(shareChannels) + ';\n' +
  [isCampaignId, homepageCampaignId, articleCode, campaignCode, campaignDestination, localCampaignHref]
    .map(fn => fn.toString()).join('\n') +
  '\n(' + bindCampaignLinks.toString() + ')();\n})();</script>';

/** Use compiler output, never guessed asset hashes. Keep unrelated routes lazy. */
export function routePreloads(stats, entryPoint) {
  const entries = Object.entries(stats.outputs).filter(
    ([, output]) => output.entryPoint === entryPoint,
  );
  if (entries.length !== 1) throw new Error('Route preload entry unavailable.');
  const paths = new Set();
  const visit = (path) => {
    if (paths.has(path)) return;
    if (!/^[\w-]+\.js$/.test(path) || !stats.outputs[path])
      throw new Error('Invalid preload asset.');
    paths.add(path);
    for (const dependency of stats.outputs[path].imports ?? []) {
      if (
        !dependency.external &&
        dependency.kind !== 'dynamic-import' &&
        dependency.path.endsWith('.js')
      )
        visit(dependency.path);
    }
  };
  visit(entries[0][0]);
  return [...paths];
}
/** Mirror the actual first picture, not a separately maintained asset list.
 * Only AVIF is preloaded: adding WebP too would fetch both in capable browsers.
 * Media queries are mutually exclusive; srcset/sizes retain browser selection.
 */
export function homeLcpPreloads(html) {
  const opener = html.match(/<section\b[^>]*\bdata-slide-id="[^"]+"[^>]*>([\s\S]*?)<\/section>/);
  if (!opener) return '';
  if (/\shidden(?:=|\s|>)/.test(opener[0].slice(0, opener[0].indexOf('>') + 1)))
    throw new Error('Homepage opener is hidden.');
  const picture = opener[1].match(
    /<app-slide-image\b[^>]*\bclass="background"[^>]*>([\s\S]*?)<\/app-slide-image>/,
  )?.[1];
  if (!picture) throw new Error('Homepage LCP background unavailable.');
  const attributes = (tag) =>
    Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
  const sources = [...picture.matchAll(/<source\b[^>]*>/g)]
    .map(([tag]) => attributes(tag))
    .filter((s) => s.type === 'image/avif');
  if (sources.length !== 2 || sources[0].media !== '(max-width: 600px)' || sources[1].media)
    throw new Error('Unexpected homepage responsive picture contract.');
  return sources
    .map((source) => {
      if (!source.srcset || !source.sizes)
        throw new Error('Homepage responsive candidates unavailable.');
      const media = source.media || 'not all and (max-width: 600px)';
      const href = source.srcset.split(',')[0].trim().split(/\s+/)[0];
      return `<link data-home-lcp rel="preload" as="image" type="image/avif" media="${media}" href="${href}" imagesrcset="${source.srcset}" imagesizes="${source.sizes}" fetchpriority="high">`;
    })
    .join('');
}
// Serializes into the prerendered page. Keep the first paint independent of hydration
// while starting immediately on desktop or when the visitor interacts.
function startThingamajob(entry, dependencies) {
  let started = false;
  let observer;
  let fallback;
  const start = () => {
    if (started) return;
    started = true;
    observer?.disconnect();
    clearTimeout(fallback);
    window.removeEventListener('pointerdown', start);
    window.removeEventListener('keydown', start);

    for (const path of dependencies) {
      const href = '/' + path;
      if (document.querySelector('link[rel="modulepreload"][href="' + href + '"]')) continue;
      const hint = document.createElement('link');
      hint.rel = 'modulepreload';
      hint.fetchPriority = 'low';
      hint.href = href;
      document.head.append(hint);
    }
    const script = document.createElement('script');
    script.type = 'module';
    script.fetchPriority = 'low';
    script.src = '/' + entry;
    document.head.append(script);
  };

  if (!matchMedia('(max-width: 700px)').matches || !('PerformanceObserver' in window)) {
    start();
    return;
  }
  window.addEventListener('pointerdown', start, { once: true });
  window.addEventListener('keydown', start, { once: true });
  // Background tabs and browsers without paint timing must still start normally.
  fallback = setTimeout(start, 650);
  try {
    observer = new PerformanceObserver((list) => {
      if (list.getEntries().some(({ name }) => name === 'first-contentful-paint')) start();
    });
    observer.observe({ type: 'paint', buffered: true });
  } catch {
    start();
  }
}

// Angular already inlined the first-screen rules. Inlining the rest of the sheet
// again made the prerender ~34 KB heavier and delayed first paint. The full sheet
// stays a print stylesheet so it cannot block paint; an external script applies it
// after download. An onload attribute would violate the site's script policy.
export function releaseFullStylesheet(html) {
  if (!/<style>/.test(html)) return null;
  const noscripts = [];
  let next = html.replace(/<noscript>[\s\S]*?<\/noscript>/gi, (block) => {
    noscripts.push(block);
    return `<!--PUBLIC_NOSCRIPT_${noscripts.length - 1}-->`;
  });
  let kept = false;
  next = next.replace(/<link rel="stylesheet" href="(styles-[\w-]+\.css)"[^>]*>/g, (_match, href) => {
    if (kept) return '';
    kept = true;
    return `<link rel="stylesheet" href="${href}" media="print" data-public-styles>`;
  });
  next = next.replace(/<!--PUBLIC_NOSCRIPT_(\d+)-->/g, (_match, index) => noscripts[Number(index)]);
  if (kept && !next.includes('/js/public-styles.js')) {
    next = next.replace(
      'data-public-styles>',
      'data-public-styles><script src="/js/public-styles.js" defer></script>',
    );
  }
  return kept ? next : null;
}

// These pages already ship readable, navigable HTML. On mobile, enhance the
// page on visitor intent or the quiet fallback instead of tying the cost of
// Angular startup to whether the hero happened to load from cache.
export function startHome(entry, dependencies, waitForDesktopHero = false, fitRetryKey = '') {
  // The first Tab can arrive before Angular installs its keyboard listener.
  document.addEventListener('keydown', () => {
    document.documentElement.dataset.keyboardIntent = 'true';
  }, { capture: true, once: true });
  let started = false;
  let fallback;
  let observer;
  const hero = document.querySelector('img[fetchpriority="high"]');
  const interactions = ['pointerdown', 'keydown', 'click', 'wheel', 'touchstart'];
  const start = (event) => {
    if (started) return;
    started = true;
    clearTimeout(fallback);
    observer?.disconnect();
    for (const type of interactions) window.removeEventListener(type, start);
    hero?.removeEventListener('error', start);
    const target = event && event.target;
    if (target && target.closest && target.closest('.carousel__controls')) {
      document.documentElement.dataset.carouselPaused = 'true';
    }

    for (const path of dependencies) {
      const href = '/' + path;
      if (document.querySelector('link[rel="modulepreload"][href="' + href + '"]')) continue;
      const hint = document.createElement('link');
      hint.rel = 'modulepreload';
      hint.fetchPriority = 'low';
      hint.href = href;
      document.head.append(hint);
    }
    const script = document.createElement('script');
    script.type = 'module';
    script.fetchPriority = 'low';
    script.src = '/' + entry;
    document.head.append(script);
  };

  // A visitor retrying a failed widget has already asked for interactivity.
  try {
    if (fitRetryKey && sessionStorage.getItem(fitRetryKey) === location.pathname) {
      start();
      return;
    }
  } catch {
    /* Normal hydration still runs when storage is unavailable. */
  }
  const desktop = !matchMedia('(max-width: 700px)').matches;
  if (!hero || (desktop && (!waitForDesktopHero ||
      !window.PerformanceObserver?.supportedEntryTypes?.includes('largest-contentful-paint')))) {
    start();
    return;
  }
  for (const type of interactions)
    window.addEventListener(type, start, { once: true, passive: true });
  if (desktop) {
    // The prerendered homepage can paint the hero before Angular requests its bundles.
    fallback = setTimeout(start, 650);
    observer = new PerformanceObserver((list) => {
      if (list.getEntries().some((entry) => entry.element === hero)) start();
    });
    observer.observe({ type: 'largest-contentful-paint', buffered: true });
    hero.addEventListener('error', start, { once: true });
    return;
  }
  fallback = setTimeout(start, 8000);
  if (!hero.complete) hero.addEventListener('error', start, { once: true });
}

// Keep desktop Angular startup out of the frame that presents the Flex plate.
function startFlex(entry) {
  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    observer?.disconnect();
    clearTimeout(fallback);
    window.removeEventListener('pointerdown', start);
    window.removeEventListener('keydown', start);
    const script = document.createElement('script');
    script.type = 'module';
    script.fetchPriority = 'low';
    script.src = '/' + entry;
    document.head.append(script);
  };
  let observer;
  let fallback;
  if (!matchMedia('(min-width: 701px)').matches ||
      !window.PerformanceObserver?.supportedEntryTypes?.includes('largest-contentful-paint')) {
    start();
    return;
  }
  const hero = document.querySelector('app-flex-hero-slide');
  const control = hero?.querySelector('.motion-control');
  if (control) {
    const pauseBeforeHydration = (event) => {
      event.stopImmediatePropagation();
      const paused = hero.toggleAttribute('data-flex-paused');
      control.textContent = paused ? 'Resume artwork motion' : 'Pause artwork motion';
      start();
    };
    control.addEventListener('click', pauseBeforeHydration, true);
    hero.addEventListener('flex-motion-ready', () => {
      control.removeEventListener('click', pauseBeforeHydration, true);
    }, { once: true });
  }
  window.addEventListener('pointerdown', start);
  window.addEventListener('keydown', start);
  // A hidden, scrolled, or failed hero may never become the LCP candidate.
  fallback = setTimeout(start, 650);
  observer = new PerformanceObserver((list) => {
    if (list.getEntries().some((entry) =>
      entry.element?.matches('app-flex-hero-slide .plate'))) start();
  });
  observer.observe({ type: 'largest-contentful-paint', buffered: true });
}

function scheduleFlexHydration(html) {
  return html.replace(
    /<script src="(main-[\w-]+\.js)" type="module" fetchpriority="low"><\/script>/,
    (_script, entry) => '<script data-flex-hydration>(' +
      startFlex.toString().replace(/\r\n/g, '\n') + ')(' + JSON.stringify(entry) + ');</script>',
  );
}

// SCRUM-299: any other prerendered page with a high-priority hero image (the
// Blognostisphere articles) gets the same mobile hold, so main.js is not requested
// before that image becomes the LCP. Thingamajob and Flex were rewritten above, so
// their entry script no longer matches here.
function scheduleHomeHydration(html, waitForDesktopHero) {
  const hasHero = html.includes('data-home-lcp') || /<img\b[^>]*\bfetchpriority="high"/.test(html);
  if (!hasHero) return html;
  const entry = html.match(/<script src="(main-[\w-]+\.js)" type="module" fetchpriority="low"><\/script>/);
  if (!entry) return html;
  const hints = /<link rel="modulepreload" href="([\w-]+\.js)" fetchpriority="low">/g;
  const dependencies = [...new Set(Array.from(html.matchAll(hints), (match) => match[1]))];
  const startup = startHome.toString().replace(/\r\n/g, '\n');
  // Keep the executable text stable across pages so it needs one CSP hash.
  const invocation = '(' + startup + ')(document.currentScript.dataset.entry,' +
    'document.currentScript.dataset.preloads.split(" ").filter(Boolean),' +
    'document.currentScript.dataset.desktopHero==="true",' + JSON.stringify(homepageFitRetryKey) + ');';
  const attributes = `data-entry="${entry[1]}" data-preloads="${dependencies.join(' ')}" data-desktop-hero="${waitForDesktopHero}"`;
  return html
    .replace(hints, '')
    .replace(entry[0], '<script data-home-hydration ' + attributes + '>' + invocation + '</script>');
}

function scheduleThingamajobHydration(html, assets) {
  const entry = html.match(/<script src="(main-[\w-]+\.js)" type="module" fetchpriority="low"><\/script>/);
  if (!entry) return html;
  const hints = /<link rel="modulepreload" href="([\w-]+\.js)" fetchpriority="low">/g;
  const dependencies = [...new Set([
    ...assets.filter((asset) => asset !== entry[1]),
    ...Array.from(html.matchAll(hints), (match) => match[1]),
  ])];
  // HTML parsing normalizes line breaks before CSP checks a script hash.
  const startup = startThingamajob.toString().replace(/\r\n/g, '\n');
  const invocation = '(' + startup + ')(' +
    JSON.stringify(entry[1]) + ',' + JSON.stringify(dependencies) + ');';
  return html
    .replace(hints, '')
    .replace(entry[0], '<script data-thingamajob-hydration>' + invocation + '</script>');
}

export async function preparePublicRender(
  directory = fileURLToPath(new URL('../dist/djamespoer/', import.meta.url)),
) {
  const stats = JSON.parse(await readFile(resolve(directory, 'browser-stats.json'), 'utf8'));
  const assets = [
    ...new Set([
      ...routePreloads(stats, 'src/main.ts'),
      ...routePreloads(stats, 'src/app/components/thingamajob-product/thingamajob-product.ts'),
    ]),
  ];
  // Apply the established stylesheet/preload treatment to every prerendered page,
  // while keeping the CSR fallback for routes not known at build time.
  const htmlFiles = async (path) => {
    const entries = await readdir(path, { withFileTypes: true });
    const groups = await Promise.all(
      entries.map((entry) =>
        entry.isDirectory()
          ? htmlFiles(resolve(path, entry.name))
          : entry.name.endsWith('.html')
            ? [resolve(path, entry.name)]
            : [],
      ),
    );
    return groups.flat();
  };
  const browserDirectory = resolve(directory, 'browser');
  const homepageFiles = new Set([
    resolve(browserDirectory, 'index.html'),
    ...routedHomepageCampaigns.map(code => resolve(browserDirectory, code, 'index.html')),
  ]);
  for (const file of await htmlFiles(browserDirectory)) {
    // The embedded saved Town demo is a standalone document, not Angular output.
    if (file === resolve(directory, 'browser', 'creative-town-hero', 'index.html')) continue;
    let html = await readFile(file, 'utf8');
    // Keep Angular's critical <style> and load the rest of the sheet after paint.
    // Pages without that block still inline the sheet so first paint is never unstyled.
    const released = releaseFullStylesheet(html);
    if (released) html = released;
    else if (!html.includes('data-public-styles')) {
      const link = html.match(/<link rel="stylesheet" href="(styles-[\w-]+\.css)"[^>]*>/);
      if (!link) throw new Error('Public stylesheet unavailable.');
      const css = await readFile(resolve(directory, 'browser', link[1]), 'utf8');
      if (/<\/style/i.test(css)) throw new Error('Unsafe stylesheet content.');
      let first = true;
      html = html
        .replace(
          new RegExp(
            '<link rel="stylesheet" href="' + link[1].replace('.', '\\.') + '"[^>]*>',
            'g',
          ),
          () => {
            if (!first) return '';
            first = false;
            return '<style data-public-styles>' + css + '</style>';
          },
        )
        .replace('<noscript></noscript>', '');
    }
    html = html.replace(/<link\b[^>]*\bdata-home-lcp\b[^>]*>/g, '');
    const imageHint = homepageFiles.has(file) ? homeLcpPreloads(html) : '';
    const hint = `<script data-route-preloads>if(location.pathname.replace(/\\/$/,'')==='/thingamajob'){for(const href of ${JSON.stringify(assets)}){const link=document.createElement('link');link.rel='modulepreload';link.fetchPriority='low';link.href='/'+href;document.head.append(link);}}</script>`;
    // Responsive preloads must follow viewport metadata, or mobile's initial
    // layout viewport can trigger the desktop candidate before the viewport changes.
    if (imageHint) {
      if (!/<meta\b[^>]*name="viewport"[^>]*>/.test(html))
        throw new Error('Homepage viewport unavailable.');
      html = html.replace(/<meta\b[^>]*name="viewport"[^>]*>/, (meta) => meta + imageHint);
    }
    // SCRUM-284: Angular renders the Thingamajob poster preloads at the end of <head>, behind
    // ~85 KB of inline styles. Move them up beside the viewport, as the homepage does, so the
    // LCP image is requested as soon as the browser reads the top of the document.
    const posterHints = html.match(/<link\b[^>]*\bdata-thingamajob-poster\b[^>]*>/g);
    if (posterHints) {
      for (const tag of posterHints) html = html.replace(tag, '');
      html = html.replace(
        /<meta\b[^>]*name="viewport"[^>]*>/,
        (meta) => meta + posterHints.join(''),
      );
    }
    // SCRUM-284: the page is prerendered, so its first paint needs no JavaScript. Fetch the app
    // bundle and its preloaded chunks at low priority so the hero image and fonts load first;
    // hydration follows a moment later. Only the hero image keeps high priority.
    html = html
      .replace(/<script src="(main-[\w-]+\.js)" type="module">/, '<script src="$1" type="module" fetchpriority="low">')
      .replace(/<link rel="modulepreload" href="([\w-]+\.js)">/g, '<link rel="modulepreload" href="$1" fetchpriority="low">');
    const isThingamajob = file === resolve(directory, 'browser', 'thingamajob', 'index.html');
    if (isThingamajob) {
      html = scheduleThingamajobHydration(html, assets);
      // Desktop keeps the original early, low-priority fetches. The mobile decision
      // follows viewport metadata so it uses the actual layout viewport.
      const desktopHint = hint.replace('if(location.', "if(!matchMedia('(max-width: 700px)').matches&&location.");
      html = html
        .replace(/<script data-thingamajob-desktop-hints>[\s\S]*?<\/script>/, '')
        .replace('</head>', desktopHint.replace('data-route-preloads', 'data-thingamajob-desktop-hints') + '</head>');
    }
    if (file === resolve(directory, 'browser', 'blognostisphere', 'flex', 'index.html')) {
      html = scheduleFlexHydration(html);
    }
    html = scheduleHomeHydration(html, Boolean(imageHint));
    html = html
      .replace(/<script data-campaign-links>[\s\S]*?<\/script>/, '')
      .replace('</body>', () => campaignLinkScript + '</body>');
    await writeFile(
      file,
      html
        .replace(/<script data-route-preloads>[\s\S]*?<\/script>/, '')
        .replace(/<script data-home-artwork-preload>[\s\S]*?<\/script>/, '')
        .replace(/(<base\b[^>]*>)/, '$1' + (isThingamajob ? '' : hint))
        .replace('<script type="text/javascript" id="ng-event-dispatch-contract">',
          '<script id="ng-event-dispatch-contract">'),
    );
  }
  // Native Cloudflare 404 fallback, retaining Angular's CSR shell for unknown URLs
  // and dynamic routes absent from the static build. Never hydrate Home as a 404.
  const clientShell = await readFile(resolve(directory, 'browser', 'index.csr.html'), 'utf8');
  if (!clientShell.includes('<app-root></app-root>'))
    throw new Error('Client-rendered 404 shell unavailable.');
  const fallback = clientShell
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${NOT_FOUND.title}</title>`)
    .replace(/<meta\b[^>]*name="(?:description|robots)"[^>]*>/g, '')
    .replace(/<meta\b[^>]*(?:property="og:[^"]*"|name="twitter:[^"]*")[^>]*>/g, '')
    .replace(/<link\b[^>]*rel="canonical"[^>]*>/g, '')
    .replace(/<script\b[^>]*id="portfolio-structured-data"[^>]*>[\s\S]*?<\/script>/g, '')
    .replace(
      '<head>',
      `<head><meta name="robots" content="noindex, nofollow"><meta name="description" content="${NOT_FOUND.description}">`,
    )
    .replace(
      '<app-root></app-root>',
      `<app-root></app-root><noscript><div role="main"><p>404</p><h1>${NOT_FOUND.heading}</h1><p>${NOT_FOUND.description}</p><p><a href="/">Return to Home</a></p></div></noscript>`,
    );
  await writeFile(resolve(directory, 'browser', '404.html'), fallback);
  // This internal bootstrap asset is already excluded by X-Robots-Tag; keep its
  // HTML directive consistent before the router sets a real page's metadata.
  await writeFile(
    resolve(directory, 'browser', 'index.csr.html'),
    clientShell.replace(/<meta\b[^>]*name="robots"[^>]*>/g,
      '<meta name="robots" content="noindex, nofollow">'),
  );
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  await preparePublicRender();
