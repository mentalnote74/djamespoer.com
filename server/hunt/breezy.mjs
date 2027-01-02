import { getJson, checkPage } from './common.mjs';
export async function list(token) {
  const { http, data } = await getJson('https://' + token + '.breezy.hr/json');
  return {
    http,
    jobs: (Array.isArray(data) ? data : []).map((j) => ({
      url: j.url,
      company: j.company?.name,
      title: j.name,
      location: (j.location?.name || '') + (j.location?.is_remote ? ' (remote)' : ''),
      updated: j.published_date,
    })),
  };
}
export const check = checkPage;
export function id(url) {
  let m = url.match(/([a-z0-9-]+)\.breezy\.hr\/p\/([0-9a-f]{12,})/i);
  if (m) return 'bz:' + m[2].toLowerCase();
  return null;
}
