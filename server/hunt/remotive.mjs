import { getJson, htmlToText, checkPage, pageId } from './common.mjs';
export async function list(arg) {
  const remote = (loc) => (loc || 'Remote') + ' (remote)';
  const { http, data } = await getJson(
    'https://remotive.com/api/remote-jobs?limit=100&search=' + encodeURIComponent(arg),
  );
  return {
    http,
    jobs: (data?.jobs || []).map((j) => ({
      url: j.url,
      apply: j.url,
      company: j.company_name,
      title: j.title,
      location: remote(j.candidate_required_location),
      updated: j.publication_date,
      pay: j.salary || null,
      text: htmlToText(j.description || ''),
    })),
  };
}
export const check = checkPage;
export const id = pageId;
