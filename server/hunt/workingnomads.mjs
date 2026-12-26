import { getJson, htmlToText, checkPage, pageId } from './common.mjs';
export async function list(arg) {
  const remote = (loc) => (loc || 'Remote') + ' (remote)';
  const { http, data } = await getJson('https://www.workingnomads.com/api/exposed_jobs/');
  return {
    http,
    jobs: (Array.isArray(data) ? data : []).map((j) => ({
      url: j.url,
      company: j.company_name,
      title: j.title,
      location: remote(j.location),
      updated: j.pub_date,
      text: htmlToText(j.description || ''),
    })),
  };
}
export const check = checkPage;
export const id = pageId;
