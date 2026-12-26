import { getJson, htmlToText, checkPage, pageId } from './common.mjs';
export async function list(arg) {
  const remote = (loc) => (loc || 'Remote') + ' (remote)';
  const { http, data } = await getJson(
    'https://jobicy.com/api/v2/remote-jobs?count=100&geo=usa&tag=' + encodeURIComponent(arg),
  );
  return {
    http,
    jobs: (data?.jobs || []).map((j) => ({
      url: j.url,
      company: j.companyName,
      title: j.jobTitle,
      location: remote(j.jobGeo),
      updated: j.pubDate,
      pay: j.annualSalaryMin ? '$' + j.annualSalaryMin + 'â€“$' + j.annualSalaryMax : null,
      text: htmlToText(j.jobDescription || ''),
    })),
  };
}
export const check = checkPage;
export const id = pageId;
