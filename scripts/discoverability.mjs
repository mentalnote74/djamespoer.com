import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PUBLIC_PAGES, SITE_ORIGIN, publicPageForPath } from '../src/app/content/public-pages.ts';
import { AUDIENCE_ROUTES, publishedHomepageCampaigns } from '../src/app/content/campaign-path.ts';

// Source-attribution routes (résumé and platform cards) stay out of the sitemap,
// so search visitors are never counted as a résumé or platform referral.
const audienceCodes = new Set(AUDIENCE_ROUTES.map(({ code }) => code));
const indexedCampaigns = publishedHomepageCampaigns.filter((code) => !audienceCodes.has(code));

export function sitemapFor(journal) {
  if (journal?.schemaVersion !== 1 || !Array.isArray(journal.entries))
    throw Error('Journal sitemap input unavailable');
  const paths = new Set([
    ...PUBLIC_PAGES.filter(({ unlisted }) => !unlisted).map(({ path }) => path),
    ...indexedCampaigns,
  ]);
  for (const entry of journal.entries) {
    const path = `product-journal/${entry.date}`;
    if (!publicPageForPath(path)) throw Error('Invalid journal date in sitemap input');
    paths.add(path);
  }
  // Only explicit editorial dates qualify as lastmod, never build/deployment time.
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    [...paths]
      .map((path) => {
        const modified = PUBLIC_PAGES.find((page) => page.path === path)?.lastModified;
        return `  <url><loc>${SITE_ORIGIN}/${path}</loc>${modified ? `<lastmod>${modified}</lastmod>` : ''}</url>`;
      })
      .join('\n') +
    '\n</urlset>\n'
  );
}

export async function generateDiscoverability() {
  const journal = JSON.parse(await readFile('public/data/product-journal.json', 'utf8'));
  await writeFile('public/sitemap.xml', sitemapFor(journal));
  await writeFile(
    'src/app/generated/journal-routes.ts',
    '// AUTO-GENERATED from public/data/product-journal.json during prebuild.\n' +
      `export const JOURNAL_DATES: readonly string[] = ${JSON.stringify([...new Set(journal.entries.map((entry) => entry.date))])};\n`,
  );
  console.log(
    'Sitemap generated from public routes, journal dates and explicit editorial modification dates.',
  );
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  await generateDiscoverability();
