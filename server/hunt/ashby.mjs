import { HEADERS, htmlToText, placeLabel, checkPage, request } from './common.mjs';
export async function list(token) {
  const endpoint = 'https://api.ashbyhq.com/posting-api/job-board/' + token;
  const r = await request(endpoint, { headers: HEADERS, signal: AbortSignal.timeout(20000) });
  if (!r.ok) return { http: r.status, jobs: [] };
  const data = await r.json();
  return {
    http: 200,
    jobs: (data.jobs || [])
      .filter((j) => j.isListed !== false)
      .map((j) => ({
        url: j.jobUrl,
        title: j.title,
        location: placeLabel(j.location, j.workplaceType),
        updated: j.publishedAt,
        text: j.descriptionPlain || '',
      })),
  };
}
export async function check(url) {
  let m = url.match(/jobs\.ashbyhq\.com\/([^/?#]+)\/([0-9a-f-]{36})/);
  if (m) {
    const r = await request(
      'https://api.ashbyhq.com/posting-api/job-board/' + m[1] + '?includeCompensation=true',
      { headers: HEADERS },
    );
    if (!r.ok) return { open: null, http: r.status };
    const data = await r.json();
    if (!Array.isArray(data.jobs)) return { open: null, http: r.status };
    const job = data.jobs.find((x) => x.id === m[2]);
    if (!job) return { open: 0, http: 404 };
    return {
      open: 1,
      http: 200,
      title: job.title,
      location: placeLabel(job.location, job.workplaceType),
      posted: job.publishedAt,
      pay: job.compensation?.compensationTierSummary,
      text: job.descriptionPlain || htmlToText(job.descriptionHtml || ''),
    };
  }
  return checkPage(url);
}
export function id(url) {
  let m = url.match(/jobs\.ashbyhq\.com\/[^/?#]+\/([0-9a-f-]{36})/);
  if (m) return 'ab:' + m[1].toLowerCase().slice(0, 8);
  return null;
}
