import { getJson, htmlToText, checkPage } from './common.mjs';
export async function list(token) {
  const { http, data } = await getJson(
    'https://apply.workable.com/api/v1/widget/accounts/' + token,
  );
  return {
    http,
    jobs: (data?.jobs || []).map((j) => ({
      url: 'https://apply.workable.com/' + token + '/j/' + j.shortcode + '/',
      title: j.title,
      location:
        [j.city, j.state, j.country].filter(Boolean).join(', ') +
        (j.telecommuting ? ' (remote)' : ''),
      updated: j.published_on,
    })),
  };
}
export async function check(url) {
  let m = url.match(/apply\.workable\.com\/([^/]+)\/j\/([A-Za-z0-9]+)/);
  if (m) {
    const { http, data } = await getJson(
      'https://apply.workable.com/api/v2/accounts/' + m[1] + '/jobs/' + m[2],
    );
    if (http === 404 || http === 410) return { open: 0, http };
    if (!data) return { open: null, http };
    return {
      open: data.state && data.state !== 'published' ? 0 : 1,
      http,
      title: data.title,
      location:
        [data.location?.city, data.location?.region, data.location?.country]
          .filter(Boolean)
          .join(', ') + (data.remote ? ' (remote)' : ''),
      posted: data.published,
      text: htmlToText(
        [data.description, data.requirements, data.benefits].filter(Boolean).join('\n'),
      ),
    };
  }
  return checkPage(url);
}
export function id(url) {
  let m = url.match(/apply\.workable\.com\/([^/]+)\/j\/([A-Za-z0-9]+)/);
  if (m) return 'wk:' + m[1].toLowerCase() + ':' + m[2];
  return null;
}
