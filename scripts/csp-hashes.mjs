import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * SCRUM-254: the enforced CSP allows inline scripts by hash, never 'unsafe-inline'. Runs after
 * every other postbuild step that rewrites HTML, hashes each executable inline script in every
 * built page, and writes the set into the built _headers. A missing placeholder or an empty set
 * fails the build, so a deploy can never ship a policy that blocks the site's own scripts.
 */
export const PLACEHOLDER = "'inline-script-hashes'";

/** Inline scripts the browser executes: not external, not a JSON data block. */
export function inlineScriptHashes(html) {
  const hashes = new Set();
  for (const [, attributes, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/\bsrc\s*=/i.test(attributes)) continue;
    const type = /\btype\s*=\s*["']?([^"'\s>]+)/i.exec(attributes)?.[1]?.toLowerCase();
    if (type && !['text/javascript', 'module', 'application/javascript'].includes(type)) continue;
    hashes.add(`'sha256-${createHash('sha256').update(body.replace(/\r\n?/g, '\n'), 'utf8').digest('base64')}'`);
  }
  return hashes;
}

export function applyHashes(headers, hashes) {
  if (!headers.includes(PLACEHOLDER)) throw new Error('CSP hash placeholder missing from _headers.');
  if (!hashes.size) throw new Error('No inline scripts found; refusing to write an empty set.');
  return headers.replaceAll(PLACEHOLDER, [...hashes].sort().join(' '));
}

async function pages(directory) {
  const found = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) found.push(...(await pages(path)));
    else if (/\.(html|csr)$/.test(entry.name)) found.push(path);
  }
  return found;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve('dist/djamespoer/browser');
  const hashes = new Set();
  for (const page of await pages(root))
    for (const hash of inlineScriptHashes(await readFile(page, 'utf8'))) hashes.add(hash);
  const headersPath = join(root, '_headers');
  const headers = applyHashes(await readFile(headersPath, 'utf8'), hashes);
  // Cloudflare drops a _headers line longer than 2000 characters, which would
  // drop this CSP entirely.
  const maxLine = 2000;
  headers.split('\n').forEach((line, index) => {
    if (line.length > maxLine) {
      throw new Error(
        `_headers line ${index + 1} is ${line.length} characters. Cloudflare ignores lines over ${maxLine}.`,
      );
    }
  });
  await writeFile(headersPath, headers);
  console.log(`CSP: ${hashes.size} inline script hashes written to _headers.`);
}
