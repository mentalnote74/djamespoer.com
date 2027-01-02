import { getJson, htmlToText, checkPage, pageId } from './common.mjs';
export async function list(arg) {
  const remote = (loc) => (loc || 'Remote') + ' (remote)';
  const jobs = [];
  let http = 0;
  for (let offset = 0; offset < 400; offset += 20) {
    const r = await getJson('https://himalayas.app/jobs/api?limit=20&offset=' + offset);
    http = r.http;
    if (!r.data?.jobs?.length) break;
    for (const j of r.data.jobs)
      jobs.push({
        url: j.applicationLink || j.guid,
        apply: j.applicationLink,
        company: j.companyName,
        title: j.title,
        location: remote((j.locationRestrictions || []).join(', ') || 'Anywhere'),
        updated: j.pubDate
          ? new Date(j.pubDate * (j.pubDate < 1e12 ? 1000 : 1)).toISOString()
          : null,
        pay: j.minSalary ? '$' + j.minSalary + (j.maxSalary ? 'â€“$' + j.maxSalary : '') : null,
        text: htmlToText(j.description || j.excerpt || ''),
      });
  }
  return { http, jobs };
}
export const check = checkPage;
export const id = pageId;
