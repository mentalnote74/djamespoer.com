import { table } from './table.mjs';
export { checkPage as check } from './common.mjs';
// Only fetch reviewed public career sites. Expand this list with a saved response.
const hosts = ['jobs.bostonscientific.com'];
export function id(url) {
  const match = url.match(/^https:\/\/([^/]+)\/job\/[^/]+\/(\d+)/);
  return match && hosts.includes(match[1]) ? 'sf:' + match[1] + ':' + match[2] : null;
}
export function list(host) {
  if (!hosts.includes(host)) return { http: 400, jobs: [] };
  return table(
    'https://' + host + '/search/',
    /href="(\/job\/[^"]+)"[^>]*>(.*?)<\/a>/is,
    /class="jobLocation"[^>]*>(.*?)<\/span>/is,
  );
}
