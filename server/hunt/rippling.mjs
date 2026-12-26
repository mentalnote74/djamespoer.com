import { getJson, htmlToText, checkPage } from './common.mjs';
export async function list(token) {
  const { http, data } = await getJson(
    'https://api.rippling.com/platform/api/ats/v1/board/' + token + '/jobs',
  );
  // Rippling repeats a job once per location; join those into one entry.
  const jobs = new Map();
  for (const j of Array.isArray(data) ? data : []) {
    const place = j.workLocation?.label || '',
      known = jobs.get(j.uuid);
    if (known) known.location += '; ' + place;
    else
      jobs.set(j.uuid, {
        url: 'https://ats.rippling.com/' + token + '/jobs/' + j.uuid,
        title: j.name,
        location: place,
        updated: null,
      });
  }
  return { http, jobs: [...jobs.values()] };
}
export async function check(url) {
  let m = url.match(/ats\.rippling\.com\/([^/?#]+)\/jobs\/([0-9a-f-]{36})/);
  if (m) {
    const { http, data } = await getJson(
      'https://api.rippling.com/platform/api/ats/v1/board/' + m[1] + '/jobs/' + m[2],
    );
    if (http === 404 || http === 410) return { open: 0, http };
    if (!data?.name) return { open: null, http };
    return {
      open: 1,
      http,
      title: data.name,
      company: data.companyName || null,
      location: (data.workLocations || []).join('; '),
      posted: data.createdOn,
      text: htmlToText(
        [data.description?.role, data.description?.company].filter(Boolean).join('\n'),
      ),
    };
  }
  return checkPage(url);
}
export function id(url) {
  let m = url.match(/ats\.rippling\.com\/[^/]+\/jobs\/([0-9a-f]{8})/);
  if (m) return 'rp:' + m[1];
  return null;
}
