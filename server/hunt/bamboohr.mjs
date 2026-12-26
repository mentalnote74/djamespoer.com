import { getJson, htmlToText, checkPage } from './common.mjs';
// BambooHR marks the workplace with a number: 0 on-site, 1 remote, 2 hybrid.
const bambooPlace = (j) =>
  [
    j.atsLocation?.city || j.location?.city,
    j.atsLocation?.state || j.location?.state,
    j.atsLocation?.country,
  ]
    .filter(Boolean)
    .join(', ') + ({ 0: ' [onsite]', 1: ' [remote]', 2: ' [hybrid]' }[j.locationType] || '');
export async function list(token) {
  const { http, data } = await getJson('https://' + token + '.bamboohr.com/careers/list');
  return {
    http,
    jobs: (data?.result || []).map((j) => ({
      url: 'https://' + token + '.bamboohr.com/careers/' + j.id,
      title: j.jobOpeningName,
      location: bambooPlace(j),
      updated: null,
    })),
  };
}
export async function check(url) {
  let m = url.match(/([\w-]+)\.bamboohr\.com\/careers\/(\d+)/);
  if (m) {
    const { http, data } = await getJson(
      'https://' + m[1] + '.bamboohr.com/careers/' + m[2] + '/detail',
    );
    const j = data?.result?.jobOpening;
    if (http === 404 || http === 410 || (j && j.jobOpeningStatus !== 'Open'))
      return { open: 0, http };
    if (!j) return { open: null, http };
    return {
      open: 1,
      http,
      title: j.jobOpeningName,
      location: bambooPlace(j),
      posted: j.datePosted || null,
      pay: j.compensation || null,
      text: htmlToText(j.description || ''),
    };
  }
  return checkPage(url);
}
export function id(url) {
  let m = url.match(/([\w-]+)\.bamboohr\.com\/careers\/(\d+)/);
  if (m) return 'bh:' + m[1].toLowerCase() + ':' + m[2];
  return null;
}
