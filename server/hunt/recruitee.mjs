import { getJson, htmlToText, checkPage } from './common.mjs';
export async function list(token) {
  const { http, data } = await getJson('https://' + token + '.recruitee.com/api/offers/');
  return {
    http,
    jobs: (data?.offers || []).map((j) => ({
      url: j.careers_url,
      company: j.company_name,
      title: j.title,
      location: (j.location || '') + (j.remote ? ' (remote)' : ''),
      updated: j.published_at,
      direct: true,
      text: htmlToText((j.description || '') + '\n' + (j.requirements || '')),
    })),
  };
}
export const check = checkPage;
export function id(url) {
  let m = url.match(/([a-z0-9-]+)\.recruitee\.com\/o\/([^/?#]+)/i);
  if (m) return 'rc:' + m[1].toLowerCase() + ':' + m[2].toLowerCase();
  return null;
}
