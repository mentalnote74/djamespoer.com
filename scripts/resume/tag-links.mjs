/**
 * Check, or with --write set, the routing tag on every djamespoer.com link in the public résumé PDFs.
 * Only link targets change. Page content is untouched.
 *
 *   node scripts/resume/tag-links.mjs [--write] [file.pdf c-code]
 */
import { readFile, writeFile } from 'node:fs/promises';
import { PDFDict, PDFDocument, PDFName, PDFString } from 'pdf-lib';
import { AUDIENCE_ROUTES, generalCampaignCode } from '../../src/app/content/campaign-path.ts';

const publicFolder = new URL('../../public', import.meta.url);

export function taggedLink(href, code) {
  const url = new URL(href);
  if (!/^(?:www\.)?djamespoer\.com$/.test(url.hostname)) return href;
  if (url.pathname === '/' || url.pathname === '/' + code) return url.origin + '/' + code;
  return url.origin + url.pathname + '?campaign=' + code + url.hash;
}

function linkActions(pdf) {
  return pdf.getPages().flatMap(page => {
    const annotations = page.node.Annots();
    return Array.from({ length: annotations?.size() ?? 0 }, (_, index) =>
      annotations.lookupMaybe(index, PDFDict)?.lookupMaybe(PDFName.of('A'), PDFDict),
    ).filter(action => action?.has(PDFName.of('URI')) && /^https?:/.test(action.lookup(PDFName.of('URI')).decodeText()));
  });
}

async function publicResumes() {
  const { versions } = JSON.parse(await readFile(new URL('../../content/resume/versions.json', import.meta.url), 'utf8'));
  return [
    ...versions.map(({ href, assetId }) => [
      new URL(publicFolder.href + href),
      AUDIENCE_ROUTES.find(route => route.assetId === assetId).code,
    ]),
    // The earlier downloads have no code of their own.
    [new URL(publicFolder.href + '/assets/resume/d-james-poer-resume.pdf'), generalCampaignCode],
    [new URL(publicFolder.href + '/assets/resume/d-james-poer-comprehensive.pdf'), generalCampaignCode],
  ];
}

const write = process.argv.includes('--write');
const [file, code] = process.argv.slice(2).filter(argument => argument !== '--write');
let untagged = 0;
for (const [path, routeCode] of file ? [[file, code]] : await publicResumes()) {
  const pdf = await PDFDocument.load(await readFile(path), { updateMetadata: false });
  let changed = 0;
  for (const action of linkActions(pdf)) {
    const current = action.lookup(PDFName.of('URI')).decodeText();
    const tagged = taggedLink(current, routeCode);
    if (tagged === current) continue;
    changed += 1;
    console.log((write ? 'Tagged ' : 'UNTAGGED ') + current + ' -> ' + tagged);
    action.set(PDFName.of('URI'), PDFString.of(tagged));
  }
  if (write && changed) await writeFile(path, await pdf.save());
  if (!write) untagged += changed;
}
if (untagged) process.exitCode = 1;
else console.log('Every djamespoer.com link is tagged.');
