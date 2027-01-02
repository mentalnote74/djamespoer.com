import { table } from './table.mjs';
export { checkPage as check } from './common.mjs';
export function id(url) {
  const match = url.match(/^https:\/\/jobs\.jobvite\.com\/([\w-]+)\/job\/([\w-]+)/);
  return match ? 'jobvite:' + match[1] + ':' + match[2] : null;
}
export function list(token) {
  return table(
    'https://jobs.jobvite.com/' + token,
    /href="(\/[\w-]+\/job\/[\w-]+)"[^>]*>(.*?)<\/a>/is,
    /class="jv-job-list-location"[^>]*>(.*?)<\/td>/is,
  );
}
