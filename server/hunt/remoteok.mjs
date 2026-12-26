import { getJson, htmlToText, checkPage, pageId } from './common.mjs';
export async function list(arg) {
  const remote = (loc) => (loc || 'Remote') + ' (remote)';
  const { http, data } = await getJson('https://remoteok.com/api?tag=' + encodeURIComponent(arg));
  return {
    http,
    jobs: (Array.isArray(data) ? data : [])
      .filter((j) => j.id && j.position)
      .map((j) => ({
        url: j.url,
        apply: j.apply_url,
        company: j.company,
        title: j.position,
        location: remote(j.location),
        updated: j.date,
        pay: j.salary_min ? '$' + j.salary_min + (j.salary_max ? 'â€“$' + j.salary_max : '') : null,
        text: htmlToText(j.description || ''),
      })),
  };
}
export const check = checkPage;
export const id = pageId;
